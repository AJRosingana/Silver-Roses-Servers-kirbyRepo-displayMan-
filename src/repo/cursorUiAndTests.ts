import { RepoFile } from './gradleAndDocs';

export const CURSOR_UI_AND_TEST_FILES: RepoFile[] = [
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/core/cursor/TrailingCursorEngine.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Final Fantasy party & Windows cursor-trail physics engine with autonomous zone/city peel-off and formation rejoin.',
    content: `package com.secondarydisplay.ux.core.cursor

import com.secondarydisplay.ux.core.model.ActivityZone
import com.secondarydisplay.ux.core.model.FollowerBehaviorState
import com.secondarydisplay.ux.core.model.PartyFollower
import com.secondarydisplay.ux.core.model.TrailingCursorConfig
import com.secondarydisplay.ux.core.model.Vec2
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.sin

/**
 * Manages a Final Fantasy party / Windows cursor-trail follower formation behind
 * any primary cursor, bubble, or companion sprite.
 *
 * When the leader enters an [ActivityZone] (e.g., Market, Forge, Tavern), eligible
 * trailing followers autonomously peel off to perform independent mini-activities
 * before smoothly rejoining the party trail.
 */
class TrailingCursorEngine(
    initialLeaderPosition: Vec2,
    initialFollowers: List<PartyFollower>,
    private var config: TrailingCursorConfig = TrailingCursorConfig(),
    private var zones: List<ActivityZone> = emptyList()
) {
    private val pathHistory = ArrayDeque<Vec2>()
    private var leaderPosition: Vec2 = initialLeaderPosition
    private var followers: MutableList<PartyFollower> = initialFollowers.toMutableList()
    private var elapsedClockSec: Float = 0f

    init {
        pathHistory.addFirst(initialLeaderPosition)
    }

    fun updateConfig(newConfig: TrailingCursorConfig) {
        config = newConfig
    }

    fun setActivityZones(newZones: List<ActivityZone>) {
        zones = newZones
    }

    fun setLeaderPosition(position: Vec2) {
        leaderPosition = position
        val head = pathHistory.firstOrNull()
        if (head == null || head.distanceTo(position) >= 2.5f) {
            pathHistory.addFirst(position)
            while (pathHistory.size > config.maxPathHistoryPoints) {
                pathHistory.removeLast()
            }
        }
    }

    fun getFollowers(): List<PartyFollower> = followers.toList()

    fun step(deltaSeconds: Float): List<PartyFollower> {
        val dt = deltaSeconds.coerceIn(0.001f, 0.1f)
        elapsedClockSec += dt

        val activeZone = if (config.peelOffEnabled) {
            zones.firstOrNull { zone -> leaderPosition.distanceTo(zone.center) <= zone.radius }
        } else {
            null
        }

        if (activeZone != null) {
            assignAutonomousPeelOffs(activeZone)
        }

        val smoothing = 1f - exp(-config.damping * dt)
        val rejoinSmoothing = 1f - exp(-config.damping * config.rejoinSpeedMultiplier * dt)

        followers = followers.mapIndexed { idx, follower ->
            val updatedCooldown = (follower.cooldownSec - dt).coerceAtLeast(0f)
            val formationSlot = samplePathAtDistance((idx + 1) * config.spacingPx)

            when (follower.state) {
                FollowerBehaviorState.FOLLOWING -> {
                    val nextPos = lerp(follower.position, formationSlot, smoothing)
                    follower.copy(
                        position = nextPos,
                        velocity = (nextPos - follower.position) * (1f / dt),
                        cooldownSec = updatedCooldown,
                        echoTrail = updateEchoTrail(follower.echoTrail, nextPos)
                    )
                }

                FollowerBehaviorState.PEELING_OFF -> {
                    val target = follower.activityTarget ?: formationSlot
                    val nextPos = lerp(follower.position, target, smoothing * 0.9f)
                    val arrived = nextPos.distanceTo(target) < 8f
                    follower.copy(
                        position = nextPos,
                        velocity = (nextPos - follower.position) * (1f / dt),
                        state = if (arrived) FollowerBehaviorState.RUNNING_ACTIVITY else FollowerBehaviorState.PEELING_OFF,
                        cooldownSec = updatedCooldown,
                        echoTrail = updateEchoTrail(follower.echoTrail, nextPos)
                    )
                }

                FollowerBehaviorState.RUNNING_ACTIVITY -> {
                    val baseTarget = follower.activityTarget ?: follower.position
                    val phase = elapsedClockSec * 3.2f + follower.formationIndex * 1.4f
                    val bobOffset = Vec2(cos(phase) * 7f, sin(phase * 1.3f) * 5f)
                    val nextPos = lerp(follower.position, baseTarget + bobOffset, smoothing)
                    val nextElapsed = follower.activityElapsedSec + dt
                    val finished = nextElapsed >= follower.activityDurationSec

                    follower.copy(
                        position = nextPos,
                        velocity = (nextPos - follower.position) * (1f / dt),
                        activityElapsedSec = nextElapsed,
                        state = if (finished) FollowerBehaviorState.REJOINING else FollowerBehaviorState.RUNNING_ACTIVITY,
                        echoTrail = updateEchoTrail(follower.echoTrail, nextPos)
                    )
                }

                FollowerBehaviorState.REJOINING -> {
                    val nextPos = lerp(follower.position, formationSlot, rejoinSmoothing)
                    val rejoined = nextPos.distanceTo(formationSlot) < 12f
                    follower.copy(
                        position = nextPos,
                        velocity = (nextPos - follower.position) * (1f / dt),
                        state = if (rejoined) FollowerBehaviorState.FOLLOWING else FollowerBehaviorState.REJOINING,
                        assignedZoneId = if (rejoined) null else follower.assignedZoneId,
                        activityLabel = if (rejoined) null else "Rejoining",
                        activityTarget = if (rejoined) null else follower.activityTarget,
                        activityElapsedSec = if (rejoined) 0f else follower.activityElapsedSec,
                        cooldownSec = if (rejoined) config.rejoinCooldownSec else updatedCooldown,
                        echoTrail = updateEchoTrail(follower.echoTrail, nextPos)
                    )
                }
            }
        }.toMutableList()

        return followers.toList()
    }

    fun recallAllToFormation() {
        followers = followers.map { follower ->
            if (follower.state == FollowerBehaviorState.PEELING_OFF ||
                follower.state == FollowerBehaviorState.RUNNING_ACTIVITY
            ) {
                follower.copy(
                    state = FollowerBehaviorState.REJOINING,
                    activityLabel = "Rejoining"
                )
            } else {
                follower
            }
        }.toMutableList()
    }

    private fun assignAutonomousPeelOffs(zone: ActivityZone) {
        val activeVisitors = followers.count {
            it.assignedZoneId == zone.id &&
                (it.state == FollowerBehaviorState.PEELING_OFF || it.state == FollowerBehaviorState.RUNNING_ACTIVITY)
        }
        var remainingSlots = (zone.maxConcurrentVisitors - activeVisitors).coerceAtLeast(0)
        if (remainingSlots == 0) return

        for (index in followers.indices.reversed()) {
            if (remainingSlots <= 0) break
            val member = followers[index]
            if (member.state == FollowerBehaviorState.FOLLOWING && member.cooldownSec <= 0f) {
                val offset = zone.stationOffsets[
                    (activeVisitors + (zone.maxConcurrentVisitors - remainingSlots)) % zone.stationOffsets.size
                ]
                followers[index] = member.copy(
                    state = FollowerBehaviorState.PEELING_OFF,
                    assignedZoneId = zone.id,
                    activityLabel = zone.activityTitle,
                    activityTarget = zone.center + offset,
                    activityElapsedSec = 0f,
                    activityDurationSec = zone.activityDurationSec
                )
                remainingSlots--
            }
        }
    }

    internal fun samplePathAtDistance(targetDistance: Float): Vec2 {
        if (pathHistory.isEmpty()) return leaderPosition
        if (pathHistory.size == 1 || targetDistance <= 0f) return pathHistory.first()

        var accumulated = 0f
        var prev = pathHistory.first()
        for (i in 1 until pathHistory.size) {
            val curr = pathHistory[i]
            val segLen = prev.distanceTo(curr)
            if (accumulated + segLen >= targetDistance && segLen > 0.0001f) {
                val t = (targetDistance - accumulated) / segLen
                return lerp(prev, curr, t)
            }
            accumulated += segLen
            prev = curr
        }
        return pathHistory.last()
    }

    private fun updateEchoTrail(current: List<Vec2>, nextPos: Vec2): List<Vec2> {
        if (config.windowsGhostEchoCount <= 0) return emptyList()
        return (listOf(nextPos) + current).take(config.windowsGhostEchoCount)
    }

    private fun lerp(a: Vec2, b: Vec2, t: Float): Vec2 {
        val clamped = t.coerceIn(0f, 1f)
        return Vec2(
            x = a.x + (b.x - a.x) * clamped,
            y = a.y + (b.y - a.y) * clamped
        )
    }
}
`,
  },
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/ui/InteractiveCanvasView.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Low-latency Android View supporting freehand writing, drawing, eraser strokes, and stamped text notes.',
    content: `package com.secondarydisplay.ux.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.View
import com.secondarydisplay.ux.core.model.CanvasNote
import com.secondarydisplay.ux.core.model.CanvasTool
import com.secondarydisplay.ux.core.model.DrawingStroke
import com.secondarydisplay.ux.core.model.StrokePoint
import java.util.UUID

/**
 * Interactive writing and drawing canvas embedded inside [SecondaryDisplaySurface].
 * Preserves strokes across off-screen / on-screen modulation transitions.
 */
class InteractiveCanvasView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {

    var activeTool: CanvasTool = CanvasTool.PEN
    var inkColorHex: Int = Color.parseColor("#0F172A")
    var strokeWidthPx: Float = 6f
    var pendingNoteText: String = "Display Note"

    private val strokes = mutableListOf<DrawingStroke>()
    private val notes = mutableListOf<CanvasNote>()
    private var activePoints = mutableListOf<StrokePoint>()

    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }

    private val noteBoxPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
        color = Color.parseColor("#FFFFFF")
    }

    private val noteTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#0F172A")
        textSize = 32f
    }

    fun clearCanvas() {
        strokes.clear()
        notes.clear()
        activePoints.clear()
        invalidate()
    }

    fun undoLastStroke() {
        if (strokes.isNotEmpty()) {
            strokes.removeAt(strokes.lastIndex)
            invalidate()
        }
    }

    fun addNoteAt(x: Float, y: Float, text: String = pendingNoteText) {
        notes.add(
            CanvasNote(
                id = UUID.randomUUID().toString(),
                x = x,
                y = y,
                text = text,
                accentColorHex = inkColorHex
            )
        )
        invalidate()
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                parent?.requestDisallowInterceptTouchEvent(true)
                if (activeTool == CanvasTool.NOTE) {
                    addNoteAt(event.x, event.y)
                    return true
                }
                activePoints = mutableListOf(StrokePoint(event.x, event.y, event.pressure))
                invalidate()
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                if (activeTool != CanvasTool.NOTE) {
                    activePoints.add(StrokePoint(event.x, event.y, event.pressure))
                    invalidate()
                }
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                if (activeTool != CanvasTool.NOTE && activePoints.isNotEmpty()) {
                    strokes.add(
                        DrawingStroke(
                            id = UUID.randomUUID().toString(),
                            colorHex = if (activeTool == CanvasTool.ERASER) Color.WHITE else inkColorHex,
                            strokeWidthPx = if (activeTool == CanvasTool.ERASER) strokeWidthPx * 3f else strokeWidthPx,
                            isEraser = activeTool == CanvasTool.ERASER,
                            points = activePoints.toList()
                        )
                    )
                    activePoints.clear()
                    invalidate()
                }
                return true
            }
        }
        return super.onTouchEvent(event)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        canvas.drawColor(Color.parseColor("#F8FAFC"))

        for (stroke in strokes) {
            drawStroke(canvas, stroke.points, stroke.colorHex, stroke.strokeWidthPx)
        }
        if (activePoints.isNotEmpty()) {
            val activeColor = if (activeTool == CanvasTool.ERASER) Color.WHITE else inkColorHex
            val activeWidth = if (activeTool == CanvasTool.ERASER) strokeWidthPx * 3f else strokeWidthPx
            drawStroke(canvas, activePoints, activeColor, activeWidth)
        }
        for (note in notes) {
            val textWidth = noteTextPaint.measureText(note.text)
            canvas.drawRoundRect(
                note.x - 12f,
                note.y - 38f,
                note.x + textWidth + 16f,
                note.y + 14f,
                10f,
                10f,
                noteBoxPaint
            )
            canvas.drawText(note.text, note.x, note.y, noteTextPaint)
        }
    }

    private fun drawStroke(canvas: Canvas, points: List<StrokePoint>, color: Int, width: Float) {
        if (points.isEmpty()) return
        strokePaint.color = color
        strokePaint.strokeWidth = width
        val path = Path().apply {
            moveTo(points.first().x, points.first().y)
            for (i in 1 until points.size) {
                lineTo(points[i].x, points[i].y)
            }
        }
        canvas.drawPath(path, strokePaint)
    }
}
`,
  },
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/ui/SecondaryDisplaySurface.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Complete interactive simulated secondary display window with drag header, resize corner, dock/hide controls, and embedded InteractiveCanvasView.',
    content: `package com.secondarydisplay.ux.ui

import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.util.AttributeSet
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import com.secondarydisplay.ux.core.display.SimulatedDisplayController
import com.secondarydisplay.ux.core.model.DisplaySnapshot
import com.secondarydisplay.ux.core.model.DisplayVisibilityMode
import com.secondarydisplay.ux.core.model.DockEdge

/**
 * Reusable interactive simulated secondary display surface bound to [SimulatedDisplayController].
 */
class SecondaryDisplaySurface @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : FrameLayout(context, attrs) {

    val canvasView: InteractiveCanvasView = InteractiveCanvasView(context)
    private var controller: SimulatedDisplayController? = null

    private var dragStartRawX = 0f
    private var dragStartRawY = 0f
    private var resizeStartRawX = 0f
    private var resizeStartRawY = 0f

    init {
        background = GradientDrawable().apply {
            setColor(Color.parseColor("#FFFFFF"))
            cornerRadius = 24f
            setStroke(2, Color.parseColor("#CBD5E1"))
        }
        elevation = 14f
        clipToOutline = true

        val rootColumn = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
        }

        val headerBar = buildHeaderBar()
        rootColumn.addView(headerBar)
        rootColumn.addView(
            canvasView,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        )
        addView(rootColumn)
        addView(buildResizeHandle())
    }

    fun attachController(displayController: SimulatedDisplayController) {
        controller = displayController
    }

    fun renderSnapshot(snapshot: DisplaySnapshot) {
        visibility = if (snapshot.mode == DisplayVisibilityMode.DISMISSED) View.GONE else View.VISIBLE
        animate()
            .x(snapshot.bounds.x)
            .y(snapshot.bounds.y)
            .alpha(snapshot.opacity)
            .setDuration(180L)
            .start()

        val lp = layoutParams ?: LayoutParams(snapshot.bounds.width.toInt(), snapshot.bounds.height.toInt())
        if (lp.width != snapshot.bounds.width.toInt() || lp.height != snapshot.bounds.height.toInt()) {
            lp.width = snapshot.bounds.width.toInt()
            lp.height = snapshot.bounds.height.toInt()
            layoutParams = lp
        }
    }

    private fun buildHeaderBar(): LinearLayout {
        val bar = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(24, 14, 16, 14)
            setBackgroundColor(Color.parseColor("#0F172A"))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        val title = TextView(context).apply {
            text = "Secondary Display"
            setTextColor(Color.WHITE)
            textSize = 13f
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }

        val dockButton = createActionText("Dock") { controller?.dockTo(DockEdge.RIGHT) }
        val hideButton = createActionText("Hide") { controller?.slideOut() }
        val closeButton = createActionText("Close") { controller?.dismissIsolatedDisplay() }

        bar.addView(title)
        bar.addView(dockButton)
        bar.addView(hideButton)
        bar.addView(closeButton)

        bar.setOnTouchListener { _, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    dragStartRawX = event.rawX
                    dragStartRawY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = event.rawX - dragStartRawX
                    val dy = event.rawY - dragStartRawY
                    dragStartRawX = event.rawX
                    dragStartRawY = event.rawY
                    controller?.dragBy(dx, dy)
                    true
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    controller?.finishDrag(autoSnapToEdge = true)
                    true
                }
                else -> false
            }
        }
        return bar
    }

    private fun buildResizeHandle(): View {
        return View(context).apply {
            layoutParams = LayoutParams(44, 44, Gravity.BOTTOM or Gravity.END)
            setBackgroundColor(Color.parseColor("#2563EB"))
            alpha = 0.25f
            setOnTouchListener { _, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        resizeStartRawX = event.rawX
                        resizeStartRawY = event.rawY
                        true
                    }
                    MotionEvent.ACTION_MOVE -> {
                        val dw = event.rawX - resizeStartRawX
                        val dh = event.rawY - resizeStartRawY
                        resizeStartRawX = event.rawX
                        resizeStartRawY = event.rawY
                        controller?.resizeBy(dw, dh)
                        true
                    }
                    else -> false
                }
            }
        }
    }

    private fun createActionText(label: String, onClick: () -> Unit): TextView {
        return TextView(context).apply {
            text = label
            setTextColor(Color.parseColor("#CBD5E1"))
            textSize = 12f
            setPadding(16, 6, 16, 6)
            setOnClickListener { onClick() }
        }
    }
}
`,
  },
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/ui/TrailingPartyOverlayView.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Overlay View rendering activity zones, Windows cursor ghost echoes, and Final Fantasy party followers.',
    content: `package com.secondarydisplay.ux.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.util.AttributeSet
import android.view.View
import com.secondarydisplay.ux.core.model.ActivityZone
import com.secondarydisplay.ux.core.model.FollowerBehaviorState
import com.secondarydisplay.ux.core.model.PartyFollower

/**
 * Transparent overlay rendering the trailing cursor party formation,
 * Windows cursor ghost trails, and autonomous town/city activity zones.
 */
class TrailingPartyOverlayView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {

    private var followers: List<PartyFollower> = emptyList()
    private var zones: List<ActivityZone> = emptyList()

    private val zoneStrokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 3f
        color = Color.parseColor("#64748B")
    }

    private val followerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }

    private val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#F8FAFC")
        textSize = 26f
        textAlign = Paint.Align.CENTER
    }

    fun submitFrame(updatedFollowers: List<PartyFollower>, activeZones: List<ActivityZone>) {
        followers = updatedFollowers
        zones = activeZones
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)

        for (zone in zones) {
            canvas.drawCircle(zone.center.x, zone.center.y, zone.radius, zoneStrokePaint)
            canvas.drawText(zone.label, zone.center.x, zone.center.y - zone.radius - 12f, labelPaint)
        }

        for (member in followers) {
            member.echoTrail.forEachIndexed { echoIdx, echoPos ->
                followerPaint.color = member.colorHex
                followerPaint.alpha = (110 - echoIdx * 24).coerceAtLeast(18)
                canvas.drawCircle(echoPos.x, echoPos.y, 13f - echoIdx * 1.8f, followerPaint)
            }

            followerPaint.color = member.colorHex
            followerPaint.alpha = 255
            canvas.drawCircle(member.position.x, member.position.y, 16f, followerPaint)

            if (member.state == FollowerBehaviorState.RUNNING_ACTIVITY && member.activityLabel != null) {
                canvas.drawText(
                    member.activityLabel,
                    member.position.x,
                    member.position.y - 26f,
                    labelPaint
                )
            }
        }
    }
}
`,
  },
  {
    path: 'demo-app/src/main/kotlin/com/secondarydisplay/ux/demo/KirbyCompanionAdapter.kt',
    module: 'demo',
    language: 'kotlin',
    summary: 'Reference adapter demonstrating how Kirby plugs into the project-agnostic CompanionRiderAdapter.',
    content: `package com.secondarydisplay.ux.demo

import com.secondarydisplay.ux.core.cursor.TrailingCursorEngine
import com.secondarydisplay.ux.core.display.CompanionRiderAdapter
import com.secondarydisplay.ux.core.model.DisplayBounds
import com.secondarydisplay.ux.core.model.RideInPhase
import com.secondarydisplay.ux.core.model.Vec2

/**
 * Example host-side adapter connecting Kirby's HUD overlay to the reusable
 * [com.secondarydisplay.ux.core.display.SimulatedDisplayController].
 */
class KirbyCompanionAdapter(
    private val cursorEngine: TrailingCursorEngine,
    private val onStatusChange: (String) -> Unit
) : CompanionRiderAdapter {

    override fun onBoardSecondaryDisplay(displayBounds: DisplayBounds) {
        onStatusChange("Kirby boarded secondary display")
    }

    override fun onStepOntoPrimaryScreen(landingPosition: Vec2) {
        cursorEngine.setLeaderPosition(landingPosition)
        onStatusChange("Kirby stepped onto primary screen")
    }

    override fun onRidePhaseChanged(phase: RideInPhase) {
        if (phase == RideInPhase.COMPLETED) {
            onStatusChange("Ride-in complete; display ready for modulation")
        }
    }
}
`,
  },
  {
    path: 'demo-app/src/main/kotlin/com/secondarydisplay/ux/demo/MainActivity.kt',
    module: 'demo',
    language: 'kotlin',
    summary: 'Working demo MainActivity showcasing ride-in transitions, canvas writing/dragging, trailing party peel-off, and non-superseding dismissal.',
    content: `package com.secondarydisplay.ux.demo

import android.graphics.Color
import android.os.Bundle
import android.view.MotionEvent
import android.widget.Button
import android.widget.FrameLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.secondarydisplay.ux.core.cursor.TrailingCursorEngine
import com.secondarydisplay.ux.core.display.HostStrategy
import com.secondarydisplay.ux.core.display.IsolatedDisplayHost
import com.secondarydisplay.ux.core.display.SimulatedDisplayController
import com.secondarydisplay.ux.core.model.ActivityZone
import com.secondarydisplay.ux.core.model.DockEdge
import com.secondarydisplay.ux.core.model.PartyFollower
import com.secondarydisplay.ux.core.model.PostRideBehavior
import com.secondarydisplay.ux.core.model.Vec2
import com.secondarydisplay.ux.core.model.ViewportSize
import com.secondarydisplay.ux.ui.SecondaryDisplaySurface
import com.secondarydisplay.ux.ui.TrailingPartyOverlayView
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var controller: SimulatedDisplayController
    private lateinit var displayHost: IsolatedDisplayHost
    private lateinit var displaySurface: SecondaryDisplaySurface
    private lateinit var partyOverlay: TrailingPartyOverlayView
    private lateinit var cursorEngine: TrailingCursorEngine

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val stageContainer = findViewById<FrameLayout>(R.id.stageContainer)
        val statusLabel = findViewById<TextView>(R.id.statusLabel)

        displaySurface = SecondaryDisplaySurface(this)
        partyOverlay = TrailingPartyOverlayView(this)
        stageContainer.addView(partyOverlay)

        val dm = resources.displayMetrics
        val zones = listOf(
            ActivityZone(
                id = "market",
                label = "Market Square",
                center = Vec2(dm.widthPixels * 0.25f, dm.heightPixels * 0.34f),
                radius = 120f,
                activityTitle = "Browsing Goods"
            ),
            ActivityZone(
                id = "forge",
                label = "Craft Forge",
                center = Vec2(dm.widthPixels * 0.72f, dm.heightPixels * 0.62f),
                radius = 120f,
                activityTitle = "Forging Gear"
            )
        )

        cursorEngine = TrailingCursorEngine(
            initialLeaderPosition = Vec2(dm.widthPixels * 0.5f, dm.heightPixels * 0.5f),
            initialFollowers = listOf(
                PartyFollower("p1", "Squire", "Vanguard", Color.parseColor("#2563EB"), 0, Vec2(200f, 300f)),
                PartyFollower("p2", "Mage", "Arcane", Color.parseColor("#7C3AED"), 1, Vec2(160f, 300f)),
                PartyFollower("p3", "Scout", "Ranger", Color.parseColor("#059669"), 2, Vec2(120f, 300f))
            ),
            zones = zones
        )

        displayHost = IsolatedDisplayHost(
            context = this,
            strategy = HostStrategy.EMBEDDED_CONTAINER,
            embeddedContainer = stageContainer
        ).also { host ->
            host.bindView(displaySurface)
            lifecycle.addObserver(host)
        }

        val kirbyAdapter = KirbyCompanionAdapter(cursorEngine) { note ->
            statusLabel.text = note
        }

        controller = SimulatedDisplayController(
            viewport = ViewportSize(dm.widthPixels.toFloat(), dm.heightPixels.toFloat()),
            lifecycleHook = displayHost,
            riderAdapter = kirbyAdapter
        )
        displaySurface.attachController(controller)

        stageContainer.setOnTouchListener { _, event ->
            if (event.actionMasked == MotionEvent.ACTION_MOVE || event.actionMasked == MotionEvent.ACTION_DOWN) {
                cursorEngine.setLeaderPosition(Vec2(event.x, event.y))
            }
            false
        }

        findViewById<Button>(R.id.btnRideIn).setOnClickListener {
            controller.startRideInSequence(
                scope = lifecycleScope,
                entryEdge = DockEdge.RIGHT,
                postRideBehavior = PostRideBehavior.REMAIN_DOCKED
            )
        }

        findViewById<Button>(R.id.btnToggleSlide).setOnClickListener {
            val current = controller.state.value
            if (current.surfaceActive && current.mode.name != "OFF_SCREEN") {
                controller.slideOut()
            } else {
                controller.restoreIsolatedDisplay(slideOnScreen = true)
            }
        }

        findViewById<Button>(R.id.btnDismissIsolated).setOnClickListener {
            controller.dismissIsolatedDisplay()
        }

        lifecycleScope.launch {
            controller.state.collect { snapshot ->
                displaySurface.renderSnapshot(snapshot)
                statusLabel.text =
                    "Mode: \${snapshot.mode} | Phase: \${snapshot.rideInPhase} | Primary Alive: \${snapshot.primaryActivityAlive}"
            }
        }

        lifecycleScope.launch {
            while (isActive) {
                val frameFollowers = cursorEngine.step(0.016f)
                partyOverlay.submitFrame(frameFollowers, zones)
                delay(16L)
            }
        }
    }
}
`,
  },
  {
    path: 'demo-app/src/main/res/layout/activity_main.xml',
    module: 'demo',
    language: 'xml',
    summary: 'Demo Activity XML layout with stage container and UX control bar.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:background="#0F172A">

    <TextView
        android:id="@+id/statusLabel"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:padding="12dp"
        android:textColor="#E2E8F0"
        android:textSize="13sp"
        android:text="SecondaryDisplay UX Demo" />

    <FrameLayout
        android:id="@+id/stageContainer"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1" />

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:padding="12dp"
        android:gravity="center">

        <Button
            android:id="@+id/btnRideIn"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Ride-In" />

        <Button
            android:id="@+id/btnToggleSlide"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:layout_marginStart="8dp"
            android:text="Slide" />

        <Button
            android:id="@+id/btnDismissIsolated"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:layout_marginStart="8dp"
            android:text="Dismiss" />
    </LinearLayout>
</LinearLayout>
`,
  },
  {
    path: 'secondary-display-ux/src/test/kotlin/com/secondarydisplay/ux/core/display/SimulatedDisplayControllerTest.kt',
    module: 'tests',
    language: 'kotlin',
    summary: 'JUnit 4 coroutine unit tests verifying Ride-In choreography, off-screen modulation, and non-superseding isolation.',
    content: `package com.secondarydisplay.ux.core.display

import com.secondarydisplay.ux.core.model.DisplayBounds
import com.secondarydisplay.ux.core.model.DisplayVisibilityMode
import com.secondarydisplay.ux.core.model.DockEdge
import com.secondarydisplay.ux.core.model.PostRideBehavior
import com.secondarydisplay.ux.core.model.RideInPhase
import com.secondarydisplay.ux.core.model.ViewportSize
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class SimulatedDisplayControllerTest {

    @Test
    fun rideInSequenceTransitionsCompanionOntoScreenThenModulatesOffScreen() = runTest {
        val controller = SimulatedDisplayController(ViewportSize(1080f, 1920f))

        controller.startRideInSequence(
            scope = this,
            entryEdge = DockEdge.RIGHT,
            postRideBehavior = PostRideBehavior.MODULATE_OFF_SCREEN,
            slideDurationMs = 500L,
            stepOffDurationMs = 500L
        )

        assertEquals(DisplayVisibilityMode.RIDING_IN, controller.state.value.mode)
        assertTrue(controller.state.value.companionRidingWindow)

        advanceTimeBy(550L)
        assertEquals(RideInPhase.COMPANION_STEPPING_ONTO_PRIMARY, controller.state.value.rideInPhase)
        assertFalse(controller.state.value.companionRidingWindow)

        advanceTimeBy(550L)
        assertEquals(DisplayVisibilityMode.OFF_SCREEN, controller.state.value.mode)
        assertEquals(RideInPhase.COMPLETED, controller.state.value.rideInPhase)
    }

    @Test
    fun dismissIsolatedDisplayDisposesOnlySecondaryTokenAndKeepsPrimaryAlive() {
        var disposedToken: String? = null
        val hook = object : SecondarySurfaceLifecycleHook {
            override fun onAttachSurface(tokenId: String, bounds: DisplayBounds) = Unit
            override fun onDisposeSurface(tokenId: String) {
                disposedToken = tokenId
            }
        }

        val controller = SimulatedDisplayController(
            viewport = ViewportSize(1080f, 1920f),
            lifecycleHook = hook
        )
        val initialToken = controller.state.value.surfaceTokenId
        assertNotNull(initialToken)

        controller.dismissIsolatedDisplay()

        assertEquals(initialToken, disposedToken)
        assertEquals(DisplayVisibilityMode.DISMISSED, controller.state.value.mode)
        assertNull(controller.state.value.surfaceTokenId)
        assertFalse(controller.state.value.surfaceActive)
        assertTrue("Primary Activity must remain alive", controller.state.value.primaryActivityAlive)
    }
}
`,
  },
  {
    path: 'secondary-display-ux/src/test/kotlin/com/secondarydisplay/ux/core/display/DisplayBoundsCalculatorTest.kt',
    module: 'tests',
    language: 'kotlin',
    summary: 'Unit tests verifying bounds clamping, min/max resize limits, edge-snap detection, and off-screen parking.',
    content: `package com.secondarydisplay.ux.core.display

import com.secondarydisplay.ux.core.model.DisplayBounds
import com.secondarydisplay.ux.core.model.DisplayConstraints
import com.secondarydisplay.ux.core.model.DockEdge
import com.secondarydisplay.ux.core.model.ViewportSize
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DisplayBoundsCalculatorTest {

    private val viewport = ViewportSize(1000f, 800f)
    private val calculator = DisplayBoundsCalculator(
        DisplayConstraints(
            minWidth = 260f,
            minHeight = 200f,
            dockMarginPx = 16f,
            offScreenPeekPx = 20f,
            edgeSnapThresholdPx = 40f
        )
    )

    @Test
    fun resizeRespectsMinimumAndMaximumConstraints() {
        val initial = DisplayBounds(100f, 100f, 320f, 240f)
        val shrunk = calculator.resize(initial, deltaWidth = -500f, deltaHeight = -500f, viewport = viewport)
        assertEquals(260f, shrunk.width, 0.01f)
        assertEquals(200f, shrunk.height, 0.01f)

        val expanded = calculator.resize(initial, deltaWidth = 2000f, deltaHeight = 2000f, viewport = viewport)
        assertTrue(expanded.width <= viewport.width * 0.85f)
        assertTrue(expanded.height <= viewport.height * 0.78f)
    }

    @Test
    fun detectSnapEdgeSnapsNearBordersOnly() {
        val nearRight = DisplayBounds(660f, 200f, 310f, 240f)
        assertEquals(DockEdge.RIGHT, calculator.detectSnapEdge(nearRight, viewport))

        val centered = DisplayBounds(340f, 260f, 300f, 240f)
        assertNull(calculator.detectSnapEdge(centered, viewport))
    }

    @Test
    fun offScreenParkingLeavesExactPeekHandle() {
        val current = DisplayBounds(200f, 200f, 320f, 240f)
        val rightParked = calculator.offScreenBounds(current, DockEdge.RIGHT, viewport)
        assertEquals(viewport.width - 20f, rightParked.x, 0.01f)

        val leftParked = calculator.offScreenBounds(current, DockEdge.LEFT, viewport)
        assertEquals(-300f, leftParked.x, 0.01f)
    }
}
`,
  },
  {
    path: 'secondary-display-ux/src/test/kotlin/com/secondarydisplay/ux/core/cursor/TrailingCursorEngineTest.kt',
    module: 'tests',
    language: 'kotlin',
    summary: 'Unit tests verifying arc-length trail following, autonomous city-zone peel-off, activity completion, and formation rejoin.',
    content: `package com.secondarydisplay.ux.core.cursor

import com.secondarydisplay.ux.core.model.ActivityZone
import com.secondarydisplay.ux.core.model.FollowerBehaviorState
import com.secondarydisplay.ux.core.model.PartyFollower
import com.secondarydisplay.ux.core.model.TrailingCursorConfig
import com.secondarydisplay.ux.core.model.Vec2
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class TrailingCursorEngineTest {

    @Test
    fun followersTrailBehindLeaderWithConfiguredSpacing() {
        val engine = TrailingCursorEngine(
            initialLeaderPosition = Vec2(0f, 0f),
            initialFollowers = listOf(
                PartyFollower("f1", "Squire", "Vanguard", 0xFF2563EB.toInt(), 0, Vec2(0f, 0f)),
                PartyFollower("f2", "Mage", "Arcane", 0xFF7C3AED.toInt(), 1, Vec2(0f, 0f))
            ),
            config = TrailingCursorConfig(spacingPx = 40f, damping = 18f, peelOffEnabled = false)
        )

        for (x in 10..200 step 10) {
            engine.setLeaderPosition(Vec2(x.toFloat(), 0f))
            engine.step(0.05f)
        }
        repeat(40) { engine.step(0.05f) }

        val result = engine.getFollowers()
        assertTrue("First follower should sit ahead of second follower", result[0].position.x > result[1].position.x)
        assertEquals(160f, result[0].position.x, 8f)
        assertEquals(120f, result[1].position.x, 8f)
    }

    @Test
    fun trailingCursorPeelsOffInCityZoneRunsActivityAndRejoinsFormation() {
        val marketZone = ActivityZone(
            id = "market",
            label = "Market Square",
            center = Vec2(300f, 300f),
            radius = 90f,
            activityTitle = "Browsing Goods",
            activityDurationSec = 1.0f,
            maxConcurrentVisitors = 1
        )

        val engine = TrailingCursorEngine(
            initialLeaderPosition = Vec2(100f, 300f),
            initialFollowers = listOf(
                PartyFollower("f1", "Squire", "Vanguard", 0xFF2563EB.toInt(), 0, Vec2(60f, 300f)),
                PartyFollower("f2", "Scout", "Ranger", 0xFF059669.toInt(), 1, Vec2(20f, 300f))
            ),
            config = TrailingCursorConfig(spacingPx = 40f, damping = 16f, peelOffEnabled = true),
            zones = listOf(marketZone)
        )

        engine.setLeaderPosition(Vec2(300f, 300f))
        engine.step(0.05f)

        val scout = engine.getFollowers().last()
        assertEquals(FollowerBehaviorState.PEELING_OFF, scout.state)
        assertEquals("market", scout.assignedZoneId)

        repeat(60) { engine.step(0.05f) }

        val afterQuest = engine.getFollowers().last()
        assertEquals(FollowerBehaviorState.FOLLOWING, afterQuest.state)
        assertEquals(null, afterQuest.assignedZoneId)
    }
}
`,
  },
  {
    path: 'secondary-display-ux/src/test/kotlin/com/secondarydisplay/ux/core/display/KirbySpatialDualityArbiterTest.kt',
    module: 'tests',
    language: 'kotlin',
    summary: 'JUnit 4 unit tests verifying REL-13 Kirby Spatial Duality Protocol ([KIRBY_NULL_UNBOUND_GRAB] vs [KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR], [SAFETY INTERCEPT], and Spit rollback).',
    content: `package com.secondarydisplay.ux.core.display

import com.secondarydisplay.ux.core.model.DisplayBounds
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class KirbySpatialDualityArbiterTest {

    private fun buildArbiter(): KirbySpatialDualityArbiter {
        val displays = listOf(
            SpatialDisplayDescriptor(
                id = "DISPLAY2",
                deviceName = "\\\\\\\\.\\\\DISPLAY2",
                bounds = DisplayBounds(0f, 0f, 1080f, 1920f),
                hasHumanInputDriver = true,
                role = KirbyDisplayRole.PRIMARY
            ),
            SpatialDisplayDescriptor(
                id = "DISPLAY1",
                deviceName = "\\\\\\\\.\\\\DISPLAY1",
                bounds = DisplayBounds(-1920f, 748f, 1920f, 1080f),
                hasHumanInputDriver = false,
                role = KirbyDisplayRole.DEV_BOX
            )
        )
        val targets = listOf(
            ProcessWindowTarget("0x5A0194", 16916, "chrome.exe", "Google Antigravity Auth", DisplayBounds(-1928f, 740f, 420f, 280f)),
            ProcessWindowTarget("0x9F0042", 31020, "modal_host.exe", "Orphaned Void Modal", DisplayBounds(-4800f, -2400f, 320f, 220f))
        )
        return KirbySpatialDualityArbiter(displays, targets)
    }

    @Test
    fun grabAllNullWindowsRelocatesVoidOrphansWithoutTouchingDevBox() {
        val arbiter = buildArbiter()
        val rescued = arbiter.grabAllNullWindows()
        assertEquals(1, rescued.size)
        assertEquals("0x9F0042", rescued.first().handle)
        assertEquals(KirbyDisplayRole.PRIMARY, arbiter.classifyBounds(rescued.first().originBounds).first)
        assertEquals(-1928f, arbiter.getWindow("0x5A0194")!!.originBounds.x, 0.01f)
    }

    @Test
    fun devBoxBlocksUnforcedSnatchWithSafetyInterceptAndCastsMirror() {
        val arbiter = buildArbiter()
        val blocked = arbiter.snatchWindow("0x5A0194", force = false)
        assertFalse(blocked.allowed)
        assertTrue(blocked.intercepted)
        assertEquals("[SAFETY INTERCEPT]", blocked.directiveTag)

        val mirror = arbiter.castDevBoxMirror("0x5A0194")
        assertEquals(-1928f, mirror.frozenOriginBounds.x, 0.01f)
        assertTrue(mirror.interactiveForwarding)
        assertEquals(KirbyDisplayRole.PRIMARY, arbiter.classifyBounds(mirror.projectedPrimaryBounds).first)
    }

    @Test
    fun spitAllRestoresOriginalCoordinatesAndReleasesMirrors() {
        val arbiter = buildArbiter()
        arbiter.grabAllNullWindows()
        arbiter.castDevBoxMirror("0x5A0194")
        val (restoredCount, releasedMirrors) = arbiter.spitAll()
        assertEquals(1, restoredCount)
        assertEquals(1, releasedMirrors)
        assertEquals(-4800f, arbiter.getWindow("0x9F0042")!!.originBounds.x, 0.01f)
    }
}
`,
  },
];
