"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Bell, Check, CheckCheck, X, Calendar, Clock, AlertCircle, Info } from "lucide-react"
import { cn } from "@/lib/utils"

interface Notification {
  id: number
  type: string
  title: string
  message: string
  is_read: boolean
  created_at: string
}

const NOTIFICATION_ICONS: Record<string, React.ReactNode> = {
  appointment_created: <Calendar className="w-4 h-4" />,
  appointment_updated: <Clock className="w-4 h-4" />,
  appointment_cancelled: <X className="w-4 h-4" />,
  appointment_reminder: <AlertCircle className="w-4 h-4" />,
  appointment_confirmed: <Check className="w-4 h-4" />,
  appointment_completed: <CheckCheck className="w-4 h-4" />,
  general: <Info className="w-4 h-4" />,
}

const NOTIFICATION_COLORS: Record<string, string> = {
  appointment_created: "bg-primary/10 text-primary",
  appointment_updated: "bg-muted text-muted-foreground",
  appointment_cancelled: "bg-destructive/10 text-destructive",
  appointment_reminder: "bg-yellow-500/10 text-yellow-500",
  appointment_confirmed: "bg-green-500/10 text-green-500",
  appointment_completed: "bg-green-500/10 text-green-500",
  general: "bg-muted text-muted-foreground",
}

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHr = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHr / 24)

  if (diffSec < 60) return "Ahora mismo"
  if (diffMin < 60) return `Hace ${diffMin} min`
  if (diffHr < 24) return `Hace ${diffHr}h`
  if (diffDay === 1) return "Ayer"
  if (diffDay < 7) return `Hace ${diffDay} días`
  return date.toLocaleDateString("es-ES", { day: "2-digit", month: "short" })
}

export default function NotificationBell() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [markingId, setMarkingId] = useState<number | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const unreadCount = notifications.filter((n) => !n.is_read).length

  const fetchNotifications = useCallback(async () => {
    const token = localStorage.getItem("access_token")
    if (!token) return

    try {
      setIsLoading(true)
      const res = await fetch("/api/notifications", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const data: Notification[] = await res.json()
      setNotifications(data)
    } catch {
      // silently fail polling
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchNotifications()
    const interval = setInterval(fetchNotifications, 30_000)
    return () => clearInterval(interval)
  }, [fetchNotifications])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside)
    }
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [isOpen])

  const markAsRead = async (id: number) => {
    const token = localStorage.getItem("access_token")
    if (!token || markingId === id) return

    const notification = notifications.find((n) => n.id === id)
    if (notification?.is_read) return

    setMarkingId(id)
    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
        )
      }
    } catch {
      // silently fail
    } finally {
      setMarkingId(null)
    }
  }

  const markAllAsRead = async () => {
    const unread = notifications.filter((n) => !n.is_read)
    await Promise.all(unread.map((n) => markAsRead(n.id)))
  }

  const handleNotificationClick = (notification: Notification) => {
    markAsRead(notification.id)
  }

  return (
    <div className="relative">
      {/* Bell Button */}
      <button
        ref={buttonRef}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={`Notificaciones${unreadCount > 0 ? `, ${unreadCount} sin leer` : ""}`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        className={cn(
          "relative flex items-center justify-center w-10 h-10 rounded-xl",
          "border border-border bg-card",
          "text-muted-foreground hover:text-foreground",
          "hover:bg-muted hover:shadow-md",
          "transition-all duration-200 active:scale-95",
          isOpen && "bg-muted text-foreground shadow-md"
        )}
      >
        <Bell
          className={cn(
            "w-5 h-5 transition-transform duration-200",
            isOpen && "rotate-12",
            unreadCount > 0 && "animate-[wiggle_1s_ease-in-out_infinite]"
          )}
        />

        {/* Unread badge */}
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className={cn(
              "absolute -top-1 -right-1",
              "min-w-[18px] h-[18px] px-1",
              "flex items-center justify-center",
              "rounded-full text-[10px] font-bold leading-none",
              "bg-primary text-primary-foreground",
              "ring-2 ring-background",
              "animate-in zoom-in duration-300"
            )}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}

        {/* Pulse ring when unread */}
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 w-[18px] h-[18px] rounded-full bg-primary opacity-40 animate-ping"
          />
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div
          ref={dropdownRef}
          role="dialog"
          aria-label="Panel de notificaciones"
          className={cn(
            "absolute right-0 top-full mt-2 z-50",
            "w-[380px] max-w-[calc(100vw-1rem)]",
            "rounded-2xl border border-border bg-card shadow-xl",
            "animate-in fade-in slide-in-from-top-2 duration-200",
            "overflow-hidden"
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10">
                <Bell className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground leading-tight">
                  Notificaciones
                </h2>
                {unreadCount > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {unreadCount} sin leer
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  title="Marcar todas como leídas"
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium",
                    "text-primary hover:bg-primary/10",
                    "transition-colors duration-150"
                  )}
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Todas
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                aria-label="Cerrar notificaciones"
                className={cn(
                  "flex items-center justify-center w-7 h-7 rounded-lg",
                  "text-muted-foreground hover:text-foreground hover:bg-muted",
                  "transition-colors duration-150"
                )}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Notification List */}
          <div
            role="list"
            className="overflow-y-auto max-h-[420px] divide-y divide-border/60 scrollbar-thin"
          >
            {isLoading && notifications.length === 0 ? (
              /* Skeleton loading */
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 animate-pulse">
                    <div className="w-8 h-8 rounded-lg bg-muted flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-muted rounded-full w-3/4" />
                      <div className="h-2.5 bg-muted rounded-full w-full" />
                      <div className="h-2 bg-muted rounded-full w-1/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length === 0 ? (
              /* Empty state */
              <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
                <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-muted mb-4">
                  <Bell className="w-6 h-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground mb-1">
                  Sin notificaciones
                </p>
                <p className="text-xs text-muted-foreground">
                  Te avisaremos cuando haya actividad en tus citas.
                </p>
              </div>
            ) : (
              notifications.map((notification) => {
                const iconNode =
                  NOTIFICATION_ICONS[notification.type] ?? NOTIFICATION_ICONS.general
                const colorClass =
                  NOTIFICATION_COLORS[notification.type] ?? NOTIFICATION_COLORS.general
                const isMarking = markingId === notification.id

                return (
                  <div
                    key={notification.id}
                    role="listitem"
                    onClick={() => handleNotificationClick(notification)}
                    className={cn(
                      "flex gap-3.5 px-5 py-4 cursor-pointer",
                      "transition-colors duration-150",
                      "hover:bg-muted/60 active:bg-muted",
                      !notification.is_read
                        ? "bg-primary/[0.03]"
                        : "opacity-70 hover:opacity-100"
                    )}
                  >
                    {/* Icon */}
                    <div
                      className={cn(
                        "flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0 mt-0.5",
                        colorClass
                      )}
                      aria-hidden="true"
                    >
                      {isMarking ? (
                        <div className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
                      ) : (
                        iconNode
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-0.5">
                        <p
                          className={cn(
                            "text-sm leading-snug line-clamp-1",
                            !notification.is_read
                              ? "font-semibold text-foreground"
                              : "font-medium text-foreground"
                          )}
                        >
                          {notification.title}
                        </p>
                        {!notification.is_read && (
                          <span
                            aria-label="No leída"
                            className="flex-shrink-0 w-2 h-2 rounded-full bg-primary mt-1.5"
                          />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed mb-1.5">
                        {notification.message}
                      </p>
                      <time
                        dateTime={notification.created_at}
                        className="text-[11px] text-muted-foreground/70 font-medium"
                      >
                        {formatRelativeTime(notification.created_at)}
                      </time>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="px-5 py-3 border-t border-border bg-muted/30">
              <button
                onClick={fetchNotifications}
                disabled={isLoading}
                className={cn(
                  "w-full flex items-center justify-center gap-1.5",
                  "text-xs text-muted-foreground hover:text-foreground",
                  "transition-colors duration-150",
                  isLoading && "opacity-50 cursor-not-allowed"
                )}
              >
                {isLoading ? (
                  <>
                    <div className="w-3 h-3 rounded-full border-2 border-current border-t-transparent animate-spin" />
                    Actualizando…
                  </>
                ) : (
                  <>
                    <Clock className="w-3 h-3" />
                    Actualiza cada 30 segundos
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Wiggle keyframe via inline style injection (fallback) */}
      <style jsx>{`
        @keyframes wiggle {
          0%, 100% { transform: rotate(0deg); }
          15% { transform: rotate(-10deg); }
          30% { transform: rotate(10deg); }
          45% { transform: rotate(-6deg); }
          60% { transform: rotate(6deg); }
          75% { transform: rotate(-3deg); }
          90% { transform: rotate(3deg); }
        }
      `}</style>
    </div>
  )
}