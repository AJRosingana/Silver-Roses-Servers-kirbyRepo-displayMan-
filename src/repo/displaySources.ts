import { RepoFile } from './gradleAndDocs';

export const DISPLAY_SOURCE_FILES: RepoFile[] = [
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/core/model/DisplayState.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Immutable display state machine models, viewport bounds, dock edges, and ride-in phases.',
    content: `package com.secondarydisplay.ux.core.model

/**
 * Spatial rectangle in host screen coordinates (pixels).
 */
data class DisplayBounds(
    val x: Float,
    val y: Float,
    val width: Float,
    val height: Float
) {
    val right: Float get() = x + width
    val bottom: Float get() = y + height
    val centerX: Float get() = x + width / 2f
    val centerY: Float get() = y + height / 2f
}

/**
 * Dimensions of the primary host screen hosting the simulated secondary display.
 */
data class ViewportSize(
    val width: Float,
    val height: Float
)

/**
 * Edge to which the simulated secondary display can dock or park off-screen.
 */
enum class DockEdge {
    LEFT,
    RIGHT,
    BOTTOM
}

/**
 * Lifecycle visibility and interaction mode of the simulated secondary display.
 */
enum class DisplayVisibilityMode {
    OFF_SCREEN,
    RIDING_IN,
    FLOATING,
    DOCKED,
    DISMISSED
}

/**
 * Choreography stages for any companion's "ride-in" entrance sequence.
 */
enum class RideInPhase {
    IDLE,
    SLIDING_IN_WITH_COMPANION,
    COMPANION_STEPPING_ONTO_PRIMARY,
    SETTLING_DISPLAY,
    COMPLETED
}

/**
 * Controls what happens to the simulated display once the companion steps onto the primary screen.
 */
enum class PostRideBehavior {
    MODULATE_OFF_SCREEN,
    REMAIN_DOCKED,
    REMAIN_FLOATING
}

/**
 * Constraints and timing parameters for display geometry and transitions.
 */
data class DisplayConstraints(
    val minWidth: Float = 260f,
    val minHeight: Float = 200f,
    val maxWidthRatio: Float = 0.85f,
    val maxHeightRatio: Float = 0.78f,
    val dockMarginPx: Float = 16f,
    val offScreenPeekPx: Float = 18f,
    val edgeSnapThresholdPx: Float = 44f
)

/**
 * Complete snapshot emitted by [com.secondarydisplay.ux.core.display.SimulatedDisplayController].
 */
data class DisplaySnapshot(
    val mode: DisplayVisibilityMode,
    val bounds: DisplayBounds,
    val dockEdge: DockEdge,
    val rideInPhase: RideInPhase,
    val companionRidingWindow: Boolean,
    val surfaceTokenId: String?,
    val surfaceActive: Boolean,
    val primaryActivityAlive: Boolean,
    val opacity: Float = 1f
)
`,
  },
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/core/model/CursorPartyModel.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Data models for Final Fantasy party / Windows cursor trail followers and autonomous city activity zones.',
    content: `package com.secondarydisplay.ux.core.model

import kotlin.math.hypot

/**
 * 2D screen coordinate or velocity vector.
 */
data class Vec2(
    val x: Float,
    val y: Float
) {
    operator fun plus(other: Vec2) = Vec2(x + other.x, y + other.y)
    operator fun minus(other: Vec2) = Vec2(x - other.x, y - other.y)
    operator fun times(scalar: Float) = Vec2(x * scalar, y * scalar)

    fun distanceTo(other: Vec2): Float = hypot(other.x - x, other.y - y)
}

/**
 * Autonomous behavior state for an individual trailing cursor / party member.
 */
enum class FollowerBehaviorState {
    FOLLOWING,
    PEELING_OFF,
    RUNNING_ACTIVITY,
    REJOINING
}

/**
 * Designated town/city/HUD zone on the primary screen where trailing cursors
 * may peel off to perform independent mini-activities before rejoining.
 */
data class ActivityZone(
    val id: String,
    val label: String,
    val center: Vec2,
    val radius: Float,
    val activityTitle: String,
    val activityDurationSec: Float = 4.5f,
    val maxConcurrentVisitors: Int = 2,
    val stationOffsets: List<Vec2> = listOf(
        Vec2(-28f, -14f),
        Vec2(28f, 16f)
    )
)

/**
 * State of a single trailing cursor / party follower.
 */
data class PartyFollower(
    val id: String,
    val name: String,
    val roleLabel: String,
    val colorHex: Int,
    val formationIndex: Int,
    val position: Vec2,
    val velocity: Vec2 = Vec2(0f, 0f),
    val state: FollowerBehaviorState = FollowerBehaviorState.FOLLOWING,
    val assignedZoneId: String? = null,
    val activityLabel: String? = null,
    val activityTarget: Vec2? = null,
    val activityElapsedSec: Float = 0f,
    val activityDurationSec: Float = 4.5f,
    val cooldownSec: Float = 0f,
    val echoTrail: List<Vec2> = emptyList()
) {
    val activityProgress: Float
        get() = if (activityDurationSec <= 0f) 1f else (activityElapsedSec / activityDurationSec).coerceIn(0f, 1f)
}

/**
 * Tunable physics and formation parameters for [com.secondarydisplay.ux.core.cursor.TrailingCursorEngine].
 */
data class TrailingCursorConfig(
    val spacingPx: Float = 44f,
    val damping: Float = 10.5f,
    val rejoinSpeedMultiplier: Float = 1.45f,
    val peelOffEnabled: Boolean = true,
    val windowsGhostEchoCount: Int = 4,
    val maxPathHistoryPoints: Int = 240,
    val rejoinCooldownSec: Float = 3.5f
)
`,
  },
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/core/model/CanvasStroke.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Drawing stroke, note annotation, and tool models for the interactive secondary display canvas.',
    content: `package com.secondarydisplay.ux.core.model

enum class CanvasTool {
    PEN,
    NOTE,
    ERASER
}

data class StrokePoint(
    val x: Float,
    val y: Float,
    val pressure: Float = 1f
)

data class DrawingStroke(
    val id: String,
    val colorHex: Int,
    val strokeWidthPx: Float,
    val isEraser: Boolean = false,
    val points: List<StrokePoint>
)

data class CanvasNote(
    val id: String,
    val x: Float,
    val y: Float,
    val text: String,
    val accentColorHex: Int
)
`,
  },
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/core/display/CompanionRiderAdapter.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Host-agnostic adapter interface allowing Kirby or any other app mascot/avatar to ride in on the secondary display.',
    content: `package com.secondarydisplay.ux.core.display

import com.secondarydisplay.ux.core.model.DisplayBounds
import com.secondarydisplay.ux.core.model.RideInPhase
import com.secondarydisplay.ux.core.model.Vec2

/**
 * Decouples any host app's mascot, avatar, or bubble overlay (such as Kirby)
 * from the standalone secondary display library.
 */
interface CompanionRiderAdapter {
    /** Called when the companion boards the parked secondary display before slide-in. */
    fun onBoardSecondaryDisplay(displayBounds: DisplayBounds)

    /** Called when the companion steps off the arrived display onto the primary screen. */
    fun onStepOntoPrimaryScreen(landingPosition: Vec2)

    /** Called on every ride-in phase transition so host animations stay synchronized. */
    fun onRidePhaseChanged(phase: RideInPhase)
}
`,
  },
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/core/display/DisplayBoundsCalculator.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Pure geometry calculator for bounds clamping, resizing, edge-docking, and off-screen parking.',
    content: `package com.secondarydisplay.ux.core.display

import com.secondarydisplay.ux.core.model.DisplayBounds
import com.secondarydisplay.ux.core.model.DisplayConstraints
import com.secondarydisplay.ux.core.model.DockEdge
import com.secondarydisplay.ux.core.model.ViewportSize
import kotlin.math.abs

/**
 * Pure spatial math helper for [SimulatedDisplayController].
 * Zero Android View dependencies so it runs directly under standard JVM unit tests.
 */
class DisplayBoundsCalculator(
    private val constraints: DisplayConstraints = DisplayConstraints()
) {

    fun clampOnScreen(bounds: DisplayBounds, viewport: ViewportSize): DisplayBounds {
        val maxW = (viewport.width * constraints.maxWidthRatio).coerceAtLeast(constraints.minWidth)
        val maxH = (viewport.height * constraints.maxHeightRatio).coerceAtLeast(constraints.minHeight)
        val w = bounds.width.coerceIn(constraints.minWidth, maxW)
        val h = bounds.height.coerceIn(constraints.minHeight, maxH)

        val margin = constraints.dockMarginPx
        val maxX = (viewport.width - w - margin).coerceAtLeast(margin)
        val maxY = (viewport.height - h - margin).coerceAtLeast(margin)

        return DisplayBounds(
            x = bounds.x.coerceIn(margin, maxX),
            y = bounds.y.coerceIn(margin, maxY),
            width = w,
            height = h
        )
    }

    fun resize(
        current: DisplayBounds,
        deltaWidth: Float,
        deltaHeight: Float,
        viewport: ViewportSize
    ): DisplayBounds {
        val resized = current.copy(
            width = current.width + deltaWidth,
            height = current.height + deltaHeight
        )
        return clampOnScreen(resized, viewport)
    }

    fun dockBounds(
        current: DisplayBounds,
        edge: DockEdge,
        viewport: ViewportSize
    ): DisplayBounds {
        val clamped = clampOnScreen(current, viewport)
        val m = constraints.dockMarginPx
        return when (edge) {
            DockEdge.LEFT -> clamped.copy(
                x = m,
                y = ((viewport.height - clamped.height) / 2f).coerceAtLeast(m)
            )
            DockEdge.RIGHT -> clamped.copy(
                x = (viewport.width - clamped.width - m).coerceAtLeast(m),
                y = ((viewport.height - clamped.height) / 2f).coerceAtLeast(m)
            )
            DockEdge.BOTTOM -> clamped.copy(
                x = ((viewport.width - clamped.width) / 2f).coerceAtLeast(m),
                y = (viewport.height - clamped.height - m).coerceAtLeast(m)
            )
        }
    }

    /**
     * Computes parked off-screen coordinates leaving a small peek handle if desired.
     */
    fun offScreenBounds(
        current: DisplayBounds,
        edge: DockEdge,
        viewport: ViewportSize
    ): DisplayBounds {
        val peek = constraints.offScreenPeekPx
        return when (edge) {
            DockEdge.LEFT -> current.copy(x = -current.width + peek)
            DockEdge.RIGHT -> current.copy(x = viewport.width - peek)
            DockEdge.BOTTOM -> current.copy(y = viewport.height - peek)
        }
    }

    /**
     * Returns the nearest dock edge if the dragged display is within snap threshold.
     */
    fun detectSnapEdge(bounds: DisplayBounds, viewport: ViewportSize): DockEdge? {
        val threshold = constraints.edgeSnapThresholdPx
        val distLeft = abs(bounds.x - constraints.dockMarginPx)
        val distRight = abs((viewport.width - constraints.dockMarginPx) - bounds.right)
        val distBottom = abs((viewport.height - constraints.dockMarginPx) - bounds.bottom)

        val minDist = minOf(distLeft, distRight, distBottom)
        if (minDist > threshold) return null

        return when (minDist) {
            distLeft -> DockEdge.LEFT
            distRight -> DockEdge.RIGHT
            else -> DockEdge.BOTTOM
        }
    }
}
`,
  },
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/core/display/SimulatedDisplayController.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Core state machine governing off-screen/on-screen transitions, companion ride-in choreography, dragging, resizing, docking, and isolated disposal.',
    content: `package com.secondarydisplay.ux.core.display

import com.secondarydisplay.ux.core.model.DisplayBounds
import com.secondarydisplay.ux.core.model.DisplayConstraints
import com.secondarydisplay.ux.core.model.DisplaySnapshot
import com.secondarydisplay.ux.core.model.DisplayVisibilityMode
import com.secondarydisplay.ux.core.model.DockEdge
import com.secondarydisplay.ux.core.model.PostRideBehavior
import com.secondarydisplay.ux.core.model.RideInPhase
import com.secondarydisplay.ux.core.model.Vec2
import com.secondarydisplay.ux.core.model.ViewportSize
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

/**
 * Callback hook notified when the isolated secondary surface token is created or disposed.
 * Host activities implement or bridge this through [IsolatedDisplayHost].
 */
interface SecondarySurfaceLifecycleHook {
    fun onAttachSurface(tokenId: String, bounds: DisplayBounds)
    fun onDisposeSurface(tokenId: String)
}

/**
 * Project-agnostic state machine controlling a simulated secondary display window.
 *
 * Guarantees non-superseding isolation: calling [dismissIsolatedDisplay] disposes
 * only the secondary display token while preserving [DisplaySnapshot.primaryActivityAlive].
 */
class SimulatedDisplayController(
    private var viewport: ViewportSize,
    initialBounds: DisplayBounds = DisplayBounds(
        x = viewport.width - 18f,
        y = (viewport.height - 280f) / 2f,
        width = 340f,
        height = 280f
    ),
    constraints: DisplayConstraints = DisplayConstraints(),
    private val lifecycleHook: SecondarySurfaceLifecycleHook? = null,
    private val riderAdapter: CompanionRiderAdapter? = null
) {
    private val calculator = DisplayBoundsCalculator(constraints)
    private var rideInJob: Job? = null

    private val initialToken = createToken()
    private val _state = MutableStateFlow(
        DisplaySnapshot(
            mode = DisplayVisibilityMode.OFF_SCREEN,
            bounds = calculator.offScreenBounds(initialBounds, DockEdge.RIGHT, viewport),
            dockEdge = DockEdge.RIGHT,
            rideInPhase = RideInPhase.IDLE,
            companionRidingWindow = false,
            surfaceTokenId = initialToken,
            surfaceActive = true,
            primaryActivityAlive = true
        )
    )
    val state: StateFlow<DisplaySnapshot> = _state.asStateFlow()

    init {
        lifecycleHook?.onAttachSurface(initialToken, _state.value.bounds)
    }

    fun updateViewport(newViewport: ViewportSize) {
        viewport = newViewport
        _state.update { current ->
            val adjusted = when (current.mode) {
                DisplayVisibilityMode.OFF_SCREEN -> calculator.offScreenBounds(current.bounds, current.dockEdge, viewport)
                DisplayVisibilityMode.DOCKED -> calculator.dockBounds(current.bounds, current.dockEdge, viewport)
                DisplayVisibilityMode.FLOATING, DisplayVisibilityMode.RIDING_IN ->
                    calculator.clampOnScreen(current.bounds, viewport)
                DisplayVisibilityMode.DISMISSED -> current.bounds
            }
            current.copy(bounds = adjusted)
        }
    }

    fun slideIn(targetMode: DisplayVisibilityMode = DisplayVisibilityMode.DOCKED) {
        ensureSurfaceAttached()
        cancelRideIn()
        _state.update { current ->
            val nextBounds = if (targetMode == DisplayVisibilityMode.DOCKED) {
                calculator.dockBounds(current.bounds, current.dockEdge, viewport)
            } else {
                calculator.clampOnScreen(
                    current.bounds.copy(
                        x = (viewport.width - current.bounds.width) / 2f,
                        y = (viewport.height - current.bounds.height) / 2f
                    ),
                    viewport
                )
            }
            current.copy(
                mode = targetMode,
                bounds = nextBounds,
                rideInPhase = RideInPhase.IDLE,
                companionRidingWindow = false,
                opacity = 1f
            )
        }
    }

    fun slideOut(edge: DockEdge = _state.value.dockEdge) {
        if (!_state.value.surfaceActive) return
        cancelRideIn()
        _state.update { current ->
            current.copy(
                mode = DisplayVisibilityMode.OFF_SCREEN,
                dockEdge = edge,
                bounds = calculator.offScreenBounds(current.bounds, edge, viewport),
                rideInPhase = RideInPhase.IDLE,
                companionRidingWindow = false
            )
        }
    }

    fun startRideInSequence(
        scope: CoroutineScope,
        entryEdge: DockEdge = DockEdge.RIGHT,
        postRideBehavior: PostRideBehavior = PostRideBehavior.MODULATE_OFF_SCREEN,
        slideDurationMs: Long = 650L,
        stepOffDurationMs: Long = 700L
    ): Job {
        ensureSurfaceAttached()
        cancelRideIn()

        val parked = calculator.offScreenBounds(_state.value.bounds, entryEdge, viewport)
        val stageBounds = calculator.clampOnScreen(
            parked.copy(
                x = (viewport.width - parked.width) / 2f,
                y = (viewport.height - parked.height) / 2f
            ),
            viewport
        )

        riderAdapter?.onBoardSecondaryDisplay(parked)
        riderAdapter?.onRidePhaseChanged(RideInPhase.SLIDING_IN_WITH_COMPANION)

        _state.update { current ->
            current.copy(
                mode = DisplayVisibilityMode.RIDING_IN,
                dockEdge = entryEdge,
                bounds = parked,
                rideInPhase = RideInPhase.SLIDING_IN_WITH_COMPANION,
                companionRidingWindow = true,
                opacity = 1f
            )
        }

        val job = scope.launch {
            _state.update { it.copy(bounds = stageBounds) }
            delay(slideDurationMs)

            _state.update {
                it.copy(
                    rideInPhase = RideInPhase.COMPANION_STEPPING_ONTO_PRIMARY,
                    companionRidingWindow = false
                )
            }
            riderAdapter?.onRidePhaseChanged(RideInPhase.COMPANION_STEPPING_ONTO_PRIMARY)
            riderAdapter?.onStepOntoPrimaryScreen(
                Vec2(
                    x = (stageBounds.x - 56f).coerceAtLeast(48f),
                    y = stageBounds.centerY
                )
            )
            delay(stepOffDurationMs)

            _state.update { current ->
                when (postRideBehavior) {
                    PostRideBehavior.MODULATE_OFF_SCREEN -> current.copy(
                        mode = DisplayVisibilityMode.OFF_SCREEN,
                        bounds = calculator.offScreenBounds(current.bounds, entryEdge, viewport),
                        rideInPhase = RideInPhase.COMPLETED
                    )
                    PostRideBehavior.REMAIN_DOCKED -> current.copy(
                        mode = DisplayVisibilityMode.DOCKED,
                        bounds = calculator.dockBounds(current.bounds, entryEdge, viewport),
                        rideInPhase = RideInPhase.COMPLETED
                    )
                    PostRideBehavior.REMAIN_FLOATING -> current.copy(
                        mode = DisplayVisibilityMode.FLOATING,
                        bounds = calculator.clampOnScreen(current.bounds, viewport),
                        rideInPhase = RideInPhase.COMPLETED
                    )
                }
            }
            riderAdapter?.onRidePhaseChanged(RideInPhase.COMPLETED)
        }
        rideInJob = job
        return job
    }

    fun dragBy(deltaX: Float, deltaY: Float) {
        if (!_state.value.surfaceActive) return
        _state.update { current ->
            val moved = current.bounds.copy(
                x = current.bounds.x + deltaX,
                y = current.bounds.y + deltaY
            )
            current.copy(
                mode = DisplayVisibilityMode.FLOATING,
                bounds = calculator.clampOnScreen(moved, viewport)
            )
        }
    }

    fun finishDrag(autoSnapToEdge: Boolean = true) {
        if (!_state.value.surfaceActive) return
        _state.update { current ->
            val snapEdge = if (autoSnapToEdge) calculator.detectSnapEdge(current.bounds, viewport) else null
            if (snapEdge != null) {
                current.copy(
                    mode = DisplayVisibilityMode.DOCKED,
                    dockEdge = snapEdge,
                    bounds = calculator.dockBounds(current.bounds, snapEdge, viewport)
                )
            } else {
                current
            }
        }
    }

    fun resizeBy(deltaWidth: Float, deltaHeight: Float) {
        if (!_state.value.surfaceActive) return
        _state.update { current ->
            current.copy(
                bounds = calculator.resize(current.bounds, deltaWidth, deltaHeight, viewport)
            )
        }
    }

    fun dockTo(edge: DockEdge) {
        ensureSurfaceAttached()
        cancelRideIn()
        _state.update { current ->
            current.copy(
                mode = DisplayVisibilityMode.DOCKED,
                dockEdge = edge,
                bounds = calculator.dockBounds(current.bounds, edge, viewport)
            )
        }
    }

    fun dismissIsolatedDisplay() {
        cancelRideIn()
        val activeToken = _state.value.surfaceTokenId
        if (activeToken != null) {
            lifecycleHook?.onDisposeSurface(activeToken)
        }
        _state.update { current ->
            current.copy(
                mode = DisplayVisibilityMode.DISMISSED,
                rideInPhase = RideInPhase.IDLE,
                companionRidingWindow = false,
                surfaceTokenId = null,
                surfaceActive = false,
                primaryActivityAlive = true,
                opacity = 0f
            )
        }
    }

    fun restoreIsolatedDisplay(slideOnScreen: Boolean = true) {
        ensureSurfaceAttached()
        if (slideOnScreen) {
            slideIn(DisplayVisibilityMode.DOCKED)
        } else {
            slideOut(_state.value.dockEdge)
        }
    }

    private fun ensureSurfaceAttached() {
        if (_state.value.surfaceActive && _state.value.surfaceTokenId != null) return
        val newToken = createToken()
        _state.update { current ->
            current.copy(
                surfaceTokenId = newToken,
                surfaceActive = true,
                opacity = 1f
            )
        }
        lifecycleHook?.onAttachSurface(newToken, _state.value.bounds)
    }

    private fun cancelRideIn() {
        rideInJob?.cancel()
        rideInJob = null
    }

    private fun createToken(): String = "sec-disp-\${UUID.randomUUID().toString().take(8)}"
}
`,
  },
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/core/display/IsolatedDisplayHost.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'Non-superseding surface host supporting VirtualDisplay/Presentation, SYSTEM_ALERT_WINDOW overlay, or embedded ViewGroup container.',
    content: `package com.secondarydisplay.ux.core.display

import android.app.Presentation
import android.content.Context
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.Build
import android.provider.Settings
import android.view.Display
import android.view.Gravity
import android.view.Surface
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import com.secondarydisplay.ux.core.model.DisplayBounds

enum class HostStrategy {
    EMBEDDED_CONTAINER,
    SYSTEM_OVERLAY,
    VIRTUAL_DISPLAY_PRESENTATION
}

/**
 * Decouples the simulated secondary display from the primary Activity lifecycle.
 * Closing or disposing this host tears down ONLY the secondary surface/presentation
 * and never finishes the host Activity or background services.
 */
class IsolatedDisplayHost(
    private val context: Context,
    private val strategy: HostStrategy = HostStrategy.EMBEDDED_CONTAINER,
    private val embeddedContainer: ViewGroup? = null,
    private val virtualDisplaySurfaceProvider: (() -> Surface?)? = null
) : SecondarySurfaceLifecycleHook, DefaultLifecycleObserver {

    private var activeTokenId: String? = null
    private var hostedView: View? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var presentation: Presentation? = null
    private var windowManager: WindowManager? = null

    fun bindView(view: View) {
        hostedView = view
    }

    override fun onAttachSurface(tokenId: String, bounds: DisplayBounds) {
        if (activeTokenId == tokenId) return
        disposeCurrentSurface()
        activeTokenId = tokenId

        val view = hostedView ?: return
        when (strategy) {
            HostStrategy.EMBEDDED_CONTAINER -> attachEmbedded(view)
            HostStrategy.SYSTEM_OVERLAY -> attachOverlay(view, bounds)
            HostStrategy.VIRTUAL_DISPLAY_PRESENTATION -> attachVirtualDisplay(view, bounds)
        }
    }

    override fun onDisposeSurface(tokenId: String) {
        if (activeTokenId == tokenId) {
            disposeCurrentSurface()
        }
    }

    override fun onDestroy(owner: LifecycleOwner) {
        disposeCurrentSurface()
    }

    private fun attachEmbedded(view: View) {
        val parent = embeddedContainer ?: return
        if (view.parent is ViewGroup) {
            (view.parent as ViewGroup).removeView(view)
        }
        parent.addView(view)
    }

    private fun attachOverlay(view: View, bounds: DisplayBounds) {
        if (!Settings.canDrawOverlays(context)) {
            attachEmbedded(view)
            return
        }
        val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        windowManager = wm
        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }
        val params = WindowManager.LayoutParams(
            bounds.width.toInt().coerceAtLeast(260),
            bounds.height.toInt().coerceAtLeast(200),
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = bounds.x.toInt()
            y = bounds.y.toInt()
        }
        wm.addView(view, params)
    }

    private fun attachVirtualDisplay(view: View, bounds: DisplayBounds) {
        val displayManager = context.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
        val density = context.resources.displayMetrics.densityDpi
        val backingSurface = virtualDisplaySurfaceProvider?.invoke()
        if (backingSurface == null) {
            attachEmbedded(view)
            return
        }

        val vd = displayManager.createVirtualDisplay(
            "SimulatedSecondaryDisplay",
            bounds.width.toInt().coerceAtLeast(260),
            bounds.height.toInt().coerceAtLeast(200),
            density,
            backingSurface,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY or
                DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION
        )
        virtualDisplay = vd
        val display: Display = vd.display
        presentation = object : Presentation(context, display) {}.apply {
            setContentView(view)
            show()
        }
    }

    private fun disposeCurrentSurface() {
        presentation?.dismiss()
        presentation = null

        virtualDisplay?.release()
        virtualDisplay = null

        val view = hostedView
        if (view != null) {
            val wm = windowManager
            if (wm != null && view.isAttachedToWindow && strategy == HostStrategy.SYSTEM_OVERLAY) {
                runCatching { wm.removeViewImmediate(view) }
            } else if (view.parent is ViewGroup) {
                (view.parent as ViewGroup).removeView(view)
            }
        }
        activeTokenId = null
    }
}
`,
  },
  {
    path: 'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/core/display/KirbySpatialDualityArbiter.kt',
    module: 'library',
    language: 'kotlin',
    summary: 'REL-13 Kirby Spatial Duality Protocol: [KIRBY_NULL_UNBOUND_GRAB] void orphan relocation vs [KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR] non-intrusive Dev-Box mirroring & [SAFETY INTERCEPT].',
    content: `package com.secondarydisplay.ux.core.display

import com.secondarydisplay.ux.core.model.DisplayBounds
import com.secondarydisplay.ux.core.model.ViewportSize
import kotlin.math.max
import kotlin.math.min

/**
 * Kirby Spatial Duality Protocol (REL-13: "Ducks-in-a-Row Dev Boxes vs. Null-Space Grabs").
 *
 * 1. [KirbyDisplayRole.NULL] (Void / Phantom Coordinates outside all mapped displays):
 *    Presumes zero pipeline breakage -> relocates origin directly onto PRIMARY
 *    ([KirbyDualityDirective.KIRBY_NULL_UNBOUND_GRAB]).
 * 2. [KirbyDisplayRole.DEV_BOX] (Secondary monitors, dummy plugs, touchless staging displays):
 *    Presumes developer organizational box keeping throughput pipelines aligned -> blocks unforced
 *    Snatch with [SAFETY INTERCEPT], freezes origin bounds intact, and casts an interactive mirror
 *    onto PRIMARY ([KirbyDualityDirective.KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR]).
 */
enum class KirbyDisplayRole {
    PRIMARY,
    DEV_BOX,
    NULL
}

enum class KirbyDualityDirective(val tag: String) {
    KIRBY_USER_FACING_NATIVE("[KIRBY_USER_FACING_NATIVE]"),
    KIRBY_NULL_UNBOUND_GRAB("[KIRBY_NULL_UNBOUND_GRAB]"),
    KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR("[KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR]")
}

data class SpatialDisplayDescriptor(
    val id: String,
    val deviceName: String,
    val bounds: DisplayBounds,
    val hasHumanInputDriver: Boolean,
    val role: KirbyDisplayRole
)

data class ProcessWindowTarget(
    val handle: String,
    val pid: Int,
    val processName: String,
    val title: String,
    val originBounds: DisplayBounds
)

data class MirroredCastSession(
    val mirrorTokenId: String,
    val sourceHandle: String,
    val title: String,
    val frozenOriginBounds: DisplayBounds,
    val projectedPrimaryBounds: DisplayBounds,
    val interactiveForwarding: Boolean = true
)

data class SnatchResolution(
    val allowed: Boolean,
    val intercepted: Boolean,
    val directiveTag: String,
    val originBoundsAfter: DisplayBounds,
    val message: String
)

class KirbySpatialDualityArbiter(
    private var displays: List<SpatialDisplayDescriptor>,
    initialTargets: List<ProcessWindowTarget> = emptyList(),
    private val calculator: DisplayBoundsCalculator = DisplayBoundsCalculator()
) {
    private val windows = LinkedHashMap<String, ProcessWindowTarget>()
    private val preGrabOrigins = LinkedHashMap<String, DisplayBounds>()
    private val activeMirrors = LinkedHashMap<String, MirroredCastSession>()
    private var mirrorCounter = 1

    init {
        initialTargets.forEach { registerWindow(it) }
    }

    fun registerWindow(target: ProcessWindowTarget) {
        windows[target.handle] = target
    }

    fun getWindow(handle: String): ProcessWindowTarget? = windows[handle]

    fun getActiveMirrors(): List<MirroredCastSession> = activeMirrors.values.toList()

    fun classifyBounds(bounds: DisplayBounds): Pair<KirbyDisplayRole, KirbyDualityDirective> {
        val onPrimary = displays.any { it.role == KirbyDisplayRole.PRIMARY && overlaps(bounds, it.bounds) }
        if (onPrimary) {
            return KirbyDisplayRole.PRIMARY to KirbyDualityDirective.KIRBY_USER_FACING_NATIVE
        }
        val onDevBox = displays.any { it.role == KirbyDisplayRole.DEV_BOX && overlaps(bounds, it.bounds) }
        if (onDevBox) {
            return KirbyDisplayRole.DEV_BOX to KirbyDualityDirective.KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR
        }
        return KirbyDisplayRole.NULL to KirbyDualityDirective.KIRBY_NULL_UNBOUND_GRAB
    }

    fun grabAllNullWindows(): List<ProcessWindowTarget> {
        val vp = primaryViewport()
        val rescued = mutableListOf<ProcessWindowTarget>()
        for ((handle, win) in windows.entries.toList()) {
            val (role, _) = classifyBounds(win.originBounds)
            if (role != KirbyDisplayRole.NULL) continue
            preGrabOrigins.putIfAbsent(handle, win.originBounds)
            val centered = calculator.clampOnScreen(
                DisplayBounds(
                    x = (vp.width - win.originBounds.width) / 2f,
                    y = (vp.height - win.originBounds.height) / 2f,
                    width = win.originBounds.width,
                    height = win.originBounds.height
                ),
                vp
            )
            val updated = win.copy(originBounds = centered)
            windows[handle] = updated
            rescued += updated
        }
        return rescued
    }

    fun castDevBoxMirror(handle: String): MirroredCastSession {
        val win = requireNotNull(windows[handle]) { "Unknown window handle: $handle" }
        activeMirrors[handle]?.let { return it }

        val vp = primaryViewport()
        val projected = calculator.clampOnScreen(
            DisplayBounds(
                x = vp.width - min(win.originBounds.width, 360f) - 24f,
                y = 56f,
                width = win.originBounds.width,
                height = win.originBounds.height
            ),
            vp
        )
        val token = "dwm-mirror-" + mirrorCounter++.toString().padStart(3, '0')
        return MirroredCastSession(
            mirrorTokenId = token,
            sourceHandle = win.handle,
            title = win.title,
            frozenOriginBounds = win.originBounds,
            projectedPrimaryBounds = projected,
            interactiveForwarding = true
        ).also { activeMirrors[handle] = it }
    }

    fun snatchWindow(handle: String, force: Boolean = false): SnatchResolution {
        val win = requireNotNull(windows[handle]) { "Unknown window handle: $handle" }
        val (role, directive) = classifyBounds(win.originBounds)
        if (role == KirbyDisplayRole.DEV_BOX && !force) {
            return SnatchResolution(
                allowed = false,
                intercepted = true,
                directiveTag = "[SAFETY INTERCEPT]",
                originBoundsAfter = win.originBounds,
                message = "[SAFETY INTERCEPT] Refused to relocate DEV_BOX window \${win.handle}; use castDevBoxMirror or force=true."
            )
        }
        val vp = primaryViewport()
        preGrabOrigins.putIfAbsent(handle, win.originBounds)
        val relocated = calculator.clampOnScreen(
            DisplayBounds(
                x = (vp.width - win.originBounds.width) / 2f,
                y = (vp.height - win.originBounds.height) / 2f,
                width = win.originBounds.width,
                height = win.originBounds.height
            ),
            vp
        )
        windows[handle] = win.copy(originBounds = relocated)
        activeMirrors.remove(handle)
        return SnatchResolution(
            allowed = true,
            intercepted = false,
            directiveTag = directive.tag,
            originBoundsAfter = relocated,
            message = "\${directive.tag} Relocated \${win.handle} onto PRIMARY."
        )
    }

    fun spitAll(): Pair<Int, Int> {
        var restored = 0
        for ((handle, orig) in preGrabOrigins) {
            val cur = windows[handle] ?: continue
            windows[handle] = cur.copy(originBounds = orig)
            restored++
        }
        preGrabOrigins.clear()
        val mirrorsReleased = activeMirrors.size
        activeMirrors.clear()
        return restored to mirrorsReleased
    }

    private fun primaryViewport(): ViewportSize {
        val p = displays.firstOrNull { it.role == KirbyDisplayRole.PRIMARY }
        return if (p != null) ViewportSize(p.bounds.width, p.bounds.height) else ViewportSize(1080f, 1920f)
    }

    private fun overlaps(a: DisplayBounds, b: DisplayBounds): Boolean {
        val overlapW = min(a.right, b.right) - max(a.x, b.x)
        val overlapH = min(a.bottom, b.bottom) - max(a.y, b.y)
        return overlapW >= 24f && overlapH >= 24f
    }
}
`,
  },
];
