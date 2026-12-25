interface CircularProgressProps {
  /** Share of the circle that is filled, from 0 to 1, as of the last full second. */
  progress: number
  /**
   * Set while a countdown runs: the value that `progress` will have one second from
   * now. The line then moves toward it at constant speed during the whole second and
   * arrives exactly when the next second begins. Without it, the line would only start
   * to move after the digits changed and would be one second behind them.
   * Leave it out when nothing runs; the line then moves to `progress` quickly.
   */
  nextProgress?: number
  size?: number
  strokeWidth?: number
  children?: React.ReactNode
}

export function CircularProgress({
  progress,
  nextProgress,
  size = 280,
  strokeWidth = 14,
  children,
}: CircularProgressProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const isRunning = nextProgress !== undefined
  const clampedProgress = Math.min(1, Math.max(0, nextProgress ?? progress))
  const offset = circumference * (1 - clampedProgress)

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-slate-200 dark:stroke-slate-700"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className={`stroke-blue-600 transition-[stroke-dashoffset] dark:stroke-blue-400 ${
            isRunning ? 'duration-1000 ease-linear' : 'duration-300 ease-out'
          }`}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}
