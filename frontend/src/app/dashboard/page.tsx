"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"

// ─── Types ────────────────────────────────────────────────────────────────────

interface Appointment {
  id: number
  title: string
  description?: string
  client_name: string
  client_email?: string
  client_phone?: string
  start_time: string
  end_time: string
  status: string
  notes?: string
}

interface Notification {
  id: number
  title: string
  message: string
  type: string
  is_read: boolean
  created_at: string
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; classes: string; dot: string }> = {
  pending: {
    label: "Pendiente",
    classes: "bg-yellow-500/15 text-yellow-400 border border-yellow-500/30",
    dot: "bg-yellow-400",
  },
  confirmed: {
    label: "Confirmada",
    classes: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30",
    dot: "bg-emerald-400",
  },
  completed: {
    label: "Completada",
    classes: "bg-primary/15 text-primary border border-primary/30",
    dot: "bg-primary",
  },
  cancelled: {
    label: "Cancelada",
    classes: "bg-red-500/15 text-red-400 border border-red-500/30",
    dot: "bg-red-400",
  },
}

const NOTIFICATION_ICONS: Record<string, string> = {
  appointment_created: "📅",
  appointment_updated: "✏️",
  appointment_cancelled: "❌",
  appointment_reminder: "⏰",
  appointment_confirmed: "✅",
  appointment_completed: "🎉",
  general: "🔔",
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

function formatDateLong(date: Date) {
  return date.toLocaleDateString("es-ES", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  })
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfMonth(year: number, month: number) {
  const day = new Date(year, month, 1).getDay()
  return day === 0 ? 6 : day - 1 // Monday-first
}

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
]

const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]

// ─── NotificationBell ─────────────────────────────────────────────────────────

function NotificationBell({
  notifications,
  onMarkRead,
  onMarkAllRead,
}: {
  notifications: Notification[]
  onMarkRead: (id: number) => void
  onMarkAllRead: () => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const unreadCount = notifications.filter((n) => !n.is_read).length

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-xl p-2.5 bg-muted hover:bg-primary/10 transition-colors active:scale-95 duration-150"
        aria-label={`Notificaciones${unreadCount > 0 ? ` (${unreadCount} sin leer)` : ""}`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-foreground"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-primary text-primary-foreground text-[10px] flex items-center justify-center font-bold leading-none">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-14 w-96 rounded-2xl border border-border bg-card shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div>
              <h3 className="font-semibold text-foreground text-sm">Notificaciones</h3>
              {unreadCount > 0 && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {unreadCount} sin leer
                </p>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={onMarkAllRead}
                className="text-xs text-primary hover:text-primary/80 font-medium transition-colors"
              >
                Marcar todas
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <span className="text-3xl">🔔</span>
                <p className="text-sm text-muted-foreground">Sin notificaciones</p>
              </div>
            ) : (
              notifications.slice(0, 15).map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => !notif.is_read && onMarkRead(notif.id)}
                  className={`flex gap-3 px-5 py-3.5 cursor-pointer hover:bg-muted/50 transition-colors ${
                    !notif.is_read ? "bg-primary/5" : ""
                  }`}
                >
                  <span className="text-xl mt-0.5 shrink-0">
                    {NOTIFICATION_ICONS[notif.type] ?? "🔔"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-sm font-medium leading-tight ${
                          notif.is_read ? "text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {notif.title}
                      </p>
                      {!notif.is_read && (
                        <span className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                      {notif.message}
                    </p>
                    <p className="text-[11px] text-muted-foreground/60 mt-1">
                      {new Date(notif.created_at).toLocaleDateString("es-ES", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {notifications.length > 0 && (
            <div className="px-5 py-3 border-t border-border">
              <button
                onClick={() => setOpen(false)}
                className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Cerrar
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── AppointmentCard ──────────────────────────────────────────────────────────

function AppointmentCard({ appt }: { appt: Appointment }) {
  const cfg = STATUS_CONFIG[appt.status] ?? STATUS_CONFIG.pending
  const initials = appt.client_name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()

  return (
    <div className="flex gap-3 p-3 rounded-xl bg-muted/40 hover:bg-muted/70 transition-all hover:scale-[1.01] duration-200 cursor-default">
      <div className="flex flex-col items-center justify-center w-12 text-center shrink-0">
        <span className="text-lg font-bold text-primary leading-none">
          {formatTime(appt.start_time)}
        </span>
        <span className="text-[10px] text-muted-foreground mt-0.5 leading-none">
          {formatTime(appt.end_time)}
        </span>
      </div>
      <div className="w-px bg-border shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground truncate">{appt.title}</p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <img
            src={`https://picsum.photos/seed/${encodeURIComponent(appt.client_name)}/40/40`}
            alt={`Avatar de ${appt.client_name}`}
            className="h-4 w-4 rounded-full object-cover"
          />
          <p className="text-xs text-muted-foreground truncate">{appt.client_name}</p>
        </div>
        <span className={`inline-flex mt-1.5 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${cfg.classes}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
          {cfg.label}
        </span>
      </div>
    </div>
  )
}

// ─── Dashboard Page ───────────────────────────────────────────────────────────

export default function DashboardPage() {
  const router = useRouter()
  const today = new Date()

  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [calYear, setCalYear] = useState(today.getFullYear())
  const [calMonth, setCalMonth] = useState(today.getMonth())
  const [selectedDay, setSelectedDay] = useState<Date>(today)

  // ── Fetch helpers ────────────────────────────────────────────────────────────

  const fetchAll = useCallback(async () => {
    const token = localStorage.getItem("access_token")
    if (!token) {
      router.push("/login")
      return
    }
    try {
      const headers = { Authorization: `Bearer ${token}` }
      const [apptRes, notifRes] = await Promise.all([
        fetch("/api/appointments?limit=200", { headers }),
        fetch("/api/notifications?limit=50", { headers }),
      ])

      if (apptRes.status === 401 || notifRes.status === 401) {
        localStorage.removeItem("access_token")
        router.push("/login")
        return
      }

      const [apptData, notifData] = await Promise.all([
        apptRes.json(),
        notifRes.json(),
      ])

      setAppointments(Array.isArray(apptData) ? apptData : apptData.items ?? [])
      setNotifications(Array.isArray(notifData) ? notifData : notifData.items ?? [])
    } catch {
      setError("Error al cargar los datos. Inténtalo de nuevo.")
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    fetchAll()
    const interval = setInterval(fetchAll, 30_000)
    return () => clearInterval(interval)
  }, [fetchAll])

  // ── Mark notifications ───────────────────────────────────────────────────────

  const markRead = useCallback(async (id: number) => {
    const token = localStorage.getItem("access_token")
    if (!token) return
    try {
      await fetch(`/api/notifications/${id}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      })
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      )
    } catch {}
  }, [])

  const markAllRead = useCallback(async () => {
    const token = localStorage.getItem("access_token")
    if (!token) return
    try {
      await fetch("/api/notifications/read-all", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      })
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
    } catch {}
  }, [])

  // ── Logout ───────────────────────────────────────────────────────────────────

  const logout = () => {
    localStorage.removeItem("access_token")
    router.push("/login")
  }

  // ── Calendar computation ─────────────────────────────────────────────────────

  const daysInMonth = getDaysInMonth(calYear, calMonth)
  const firstDay = getFirstDayOfMonth(calYear, calMonth)

  const appointmentsByDay = appointments.reduce<Record<string, Appointment[]>>(
    (acc, appt) => {
      const key = new Date(appt.start_time).toDateString()
      if (!acc[key]) acc[key] = []
      acc[key].push(appt)
      return acc
    },
    {}
  )

  const todayAppointments = appointments
    .filter((a) => isSameDay(new Date(a.start_time), today))
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())

  const selectedAppointments = appointments
    .filter((a) => isSameDay(new Date(a.start_time), selectedDay))
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())

  const isSelectedToday = isSameDay(selectedDay, today)

  const prevMonth = () => {
    if (calMonth === 0) { setCalYear((y) => y - 1); setCalMonth(11) }
    else setCalMonth((m) => m - 1)
  }
  const nextMonth = () => {
    if (calMonth === 11) { setCalYear((y) => y + 1); setCalMonth(0) }
    else setCalMonth((m) => m + 1)
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 animate-in fade-in duration-500">
          <div className="h-12 w-12 rounded-2xl bg-primary/20 flex items-center justify-center">
            <svg
              className="animate-spin h-6 w-6 text-primary"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12" cy="12" r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          </div>
          <p className="text-muted-foreground text-sm font-medium">Cargando agenda…</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="rounded-2xl border border-border bg-card p-8 max-w-sm w-full text-center animate-in fade-in duration-500">
          <span className="text-4xl">⚠️</span>
          <h2 className="mt-4 text-lg font-semibold text-foreground">Error</h2>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <button
            onClick={fetchAll}
            className="mt-6 w-full rounded-lg bg-primary text-primary-foreground px-4 py-2.5 text-sm font-medium hover:bg-primary/90 active:scale-95 transition-all"
          >
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Brand */}
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-primary flex items-center justify-center shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-primary-foreground"
                >
                  <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                  <line x1="16" x2="16" y1="2" y2="6" />
                  <line x1="8" x2="8" y1="2" y2="6" />
                  <line x1="3" x2="21" y1="10" y2="10" />
                  <path d="m9 16 2 2 4-4" />
                </svg>
              </div>
              <div>
                <h1 className="text-base font-bold text-foreground leading-none">
                  Agenda de Citas
                </h1>
                <p className="text-[11px] text-muted-foreground mt-0.5 capitalize">
                  {formatDateLong(today)}
                </p>
              </div>
            </div>

            {/* Right actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => router.push("/appointments/new")}
                className="hidden sm:flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 active:scale-95 transition-all duration-150"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="12" x2="12" y1="5" y2="19" />
                  <line x1="5" x2="19" y1="12" y2="12" />
                </svg>
                Nueva cita
              </button>

              <NotificationBell
                notifications={notifications}
                onMarkRead={markRead}
                onMarkAllRead={markAllRead}
              />

              <div className="flex items-center gap-2 ml-1 pl-3 border-l border-border">
                <img
                  src="https://picsum.photos/seed/admin-user/40/40"
                  alt="Avatar del administrador"
                  className="h-8 w-8 rounded-full object-cover ring-2 ring-primary/30"
                />
                <div className="hidden sm:block">
                  <p className="text-xs font-semibold text-foreground leading-none">Admin</p>
                  <button
                    onClick={logout}
                    className="text-[10px] text-muted-foreground hover:text-primary transition-colors"
                  >
                    Cerrar sesión
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ── Main ────────────────────────────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {[
            {
              label: "Hoy",
              value: todayAppointments.length,
              icon: "📅",
              sub: "citas programadas",
              color: "bg-primary/10 border-primary/20",
            },
            {
              label: "Pendientes",
              value: appointments.filter((a) => a.status === "pending").length,
              icon: "⏳",
              sub: "por confirmar",
              color: "bg-yellow-500/10 border-yellow-500/20",
            },
            {
              label: "Confirmadas",
              value: appointments.filter((a) => a.status === "confirmed").length,
              icon: "✅",
              sub: "este mes",
              color: "bg-emerald-500/10 border-emerald-500/20",
            },
            {
              label: "Completadas",
              value: appointments.filter((a) => a.status === "completed").length,
              icon: "🎉",
              sub: "en total",
              color: "bg-purple-500/10 border-purple-500/20",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-2xl border ${stat.color} bg-card p-5 hover:shadow-md hover:scale-[1.02] transition-all duration-200`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">{stat.label}</p>
                  <p className="text-3xl font-bold text-foreground mt-1">{stat.value}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{stat.sub}</p>
                </div>
                <span className="text-2xl">{stat.icon}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Calendar + Sidebar grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* ── Calendar ──────────────────────────────────────────────────── */}
          <div className="lg:col-span-2 rounded-2xl border border-border bg-card shadow-sm p-6">
            {/* Calendar header */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {MONTH_NAMES[calMonth]} {calYear}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {appointments.filter((a) => {
                    const d = new Date(a.start_time)
                    return d.getFullYear() === calYear && d.getMonth() === calMonth
                  }).length} citas este mes
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={prevMonth}
                  className="rounded-lg p-2 bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground active:scale-95 transition-all duration-150"
                  aria-label="Mes anterior"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </button>
                <button
                  onClick={() => { setCalYear(today.getFullYear()); setCalMonth(today.getMonth()); setSelectedDay(today) }}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground active:scale-95 transition-all duration-150"
                >
                  Hoy
                </button>
                <button
                  onClick={nextMonth}
                  className="rounded-lg p-2 bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground active:scale-95 transition-all duration-150"
                  aria-label="Mes siguiente"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Day names */}
            <div className="grid grid-cols-7 mb-2">
              {DAY_NAMES.map((d) => (
                <div key={d} className="text-center text-[11px] font-semibold text-muted-foreground py-1.5 uppercase tracking-wide">
                  {d}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7 gap-1">
              {/* Empty prefix cells */}
              {Array.from({ length: firstDay }).map((_, i) => (
                <div key={`empty-${i}`} className="aspect-square" />
              ))}

              {/* Day cells */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1
                const cellDate = new Date(calYear, calMonth, dayNum)
                const dateKey = cellDate.toDateString()
                const dayAppts = appointmentsByDay[dateKey] ?? []
                const isToday = isSameDay(cellDate, today)
                const isSelected = isSameDay(cellDate, selectedDay)
                const hasAppts = dayAppts.length > 0

                const statusDots = dayAppts.reduce<Record<string, boolean>>((acc, a) => {
                  acc[a.status] = true
                  return acc
                }, {})

                return (
                  <button
                    key={dayNum}
                    onClick={() => setSelectedDay(cellDate)}
                    className={`relative aspect-square rounded-xl flex flex-col items-center justify-center gap-0.5 text-sm font-medium transition-all duration-150 hover:scale-[1.05] active:scale-95
                      ${isSelected && !isToday ? "bg-primary/20 text-primary ring-1 ring-primary/40" : ""}
                      ${isToday && isSelected ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25" : ""}
                      ${isToday && !isSelected ? "ring-1 ring-primary text-primary" : ""}
                      ${!isToday && !isSelected ? "hover:bg-muted text-foreground" : ""}
                    `}
                    aria-label={`${dayNum} de ${MONTH_NAMES[calMonth]}: ${dayAppts.length} citas`}
                  >
                    <span className="text-xs sm:text-sm leading-none">{dayNum}</span>
                    {hasAppts && (
                      <div className="flex items-center gap-0.5">
                        {Object.keys(statusDots).slice(0, 3).map((status) => (
                          <span
                            key={status}
                            className={`h-1 w-1 rounded-full ${
                              isToday && isSelected
                                ? "bg-primary-foreground/70"
                                : STATUS_CONFIG[status]?.dot ?? "bg-muted-foreground"
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>

            {/* Legend */}
            <div className="mt-4 pt-4 border-t border-border flex flex-wrap gap-4">
              {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                <div key={key} className="flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${cfg.dot}`} />
                  <span className="text-xs text-muted-foreground">{cfg.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Sidebar: Selected day appointments ────────────────────────── */}
          <div className="flex flex-col gap-4">
            {/* Today's summary card */}
            {!isSelectedToday && (
              <div className="rounded-2xl border border-border bg-card shadow-sm p-5">
                <div className="flex items-center gap-3 mb-3">
                  <div className="h-8 w-8 rounded-xl bg-primary flex items-center justify-center shrink-0">
                    <span className="text-sm font-bold text-primary-foreground">{today.getDate()}</span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground leading-none">Hoy</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {todayAppointments.length} citas
                    </p>
                  </div>
                </div>
                {todayAppointments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Sin citas para hoy.</p>
                ) : (
                  <div className="space-y-2">
                    {todayAppointments.slice(0, 3).map((a) => (
                      <div key={a.id} className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full shrink-0 ${STATUS_CONFIG[a.status]?.dot ?? "bg-muted-foreground"}`} />
                        <span className="text-xs text-muted-foreground truncate flex-1">{a.title}</span>
                        <span className="text-[10px] text-muted-foreground shrink-0">{formatTime(a.start_time)}</span>
                      </div>
                    ))}
                    {todayAppointments.length > 3 && (
                      <p className="text-[10px] text-muted-foreground pl-4">
                        +{todayAppointments.length - 3} más
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Selected day detail */}
            <div className="rounded-2xl border border-border bg-card shadow-sm p-5 flex-1">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    {isSelectedToday
                      ? "Citas de hoy"
                      : selectedDay.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {selectedAppointments.length} cita{selectedAppointments.length !== 1 ? "s" : ""}
                  </p>
                </div>
                {isSelectedToday && (
                  <span className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-primary/15 text-primary border border-primary/30">
                    Hoy
                  </span>
                )}
              </div>

              {selectedAppointments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
                  <img
                    src={`https://picsum.photos/seed/empty-calendar/120/120`}
                    alt="Sin citas"
                    className="h-16 w-16 rounded-2xl object-cover opacity-30"
                  />
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Sin citas</p>
                    <p className="text-xs text-muted-foreground/60 mt-0.5">
                      No hay citas programadas para este día.
                    </p>
                  </div>
                  <button
                    onClick={() => router.push("/appointments/new")}
                    className="mt-1 rounded-lg px-3 py-1.5 text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 active:scale-95 transition-all border border-primary/20"
                  >
                    + Agregar cita
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {selectedAppointments.map((appt) => (
                    <AppointmentCard key={appt.id} appt={appt} />
                  ))}
                </div>
              )}
            </div>

            {/* Quick new appointment */}
            <button
              onClick={() => router.push("/appointments/new")}
              className="sm:hidden flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-3 text-sm font-semibold hover:bg-primary/90 active:scale-95 transition-all shadow-lg shadow-primary/20"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" x2="12" y1="5" y2="19" />
                <line x1="5" x2="19" y1="12" y2="12" />
              </svg>
              Nueva cita
            </button>
          </div>
        </div>

        {/* ── Recent appointments table ──────────────────────────────────── */}
        <div className="mt-8 rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-6 py-5 border-b border-border">
            <div>
              <h2 className="text-base font-bold text-foreground">Próximas citas</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Citas programadas y pendientes
              </p>
            </div>
            <button
              onClick={() => router.push("/appointments")}
              className="text-xs font-medium text-primary hover:text-primary/80 transition-colors flex items-center gap-1"
            >
              Ver todas
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>

          {/* Table header */}
          <div className="hidden sm:grid grid-cols-5 px-6 py-2.5 bg-muted/30 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
            <span className="col-span-2">Cita / Cliente</span>
            <span>Fecha y hora</span>
            <span>Duración</span>
            <span>Estado</span>
          </div>

          <div className="divide-y divide-border">
            {appointments
              .filter((a) => ["pending", "confirmed", "scheduled"].includes(a.status))
              .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
              .slice(0, 8)
              .map((appt) => {
                const cfg = STATUS_CONFIG[appt.status] ?? STATUS_CONFIG.pending
                const start = new Date(appt.start_time)
                const end = new Date(appt.end_time)
                const durationMs = end.getTime() - start.getTime()
                const durationMin = Math.round(durationMs / 60000)

                return (
                  <div
                    key={appt.id}
                    className="grid grid-cols-1 sm:grid-cols-5 px-6 py-4 hover:bg-muted/30 transition-colors cursor-default gap-2 sm:gap-0"
                  >
                    <div className="col-span-2 flex items-center gap-3 min-w-0">
                      <img
                        src={`https://picsum.photos/seed/${encodeURIComponent(appt.client_name + appt.id)}/80/80`}
                        alt={`Avatar de ${appt.client_name}`}
                        className="h-9 w-9 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{appt.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{appt.client_name}</p>
                      </div>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-start gap-1 sm:gap-0 justify-between sm:justify-center">
                      <p className="text-sm text-foreground font-medium">
                        {formatTime(appt.start_time)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {start.toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}
                      </p>
                    </div>
                    <div className="hidden sm:flex items-center">
                      <span className="text-sm text-muted-foreground">
                        {durationMin > 0 ? `${durationMin} min` : "—"}
                      </span>
                    </div>
                    <div className="flex items-center">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.classes}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                        {cfg.label}
                      </span>
                    </div>
                  </div>
                )
              })}

            {appointments.filter((a) => ["pending", "confirmed", "scheduled"].includes(a.status)).length === 0 && (
              <div className="flex flex-col items-center justify-center py-12 gap-3">
                <img
                  src="https://picsum.photos/seed/no-appointments/200/120"
                  alt="Sin citas próximas"
                  className="h-20 w-32 rounded-xl object-cover opacity-20"
                />
                <p className="text-sm text-muted-foreground font-medium">No hay citas próximas</p>
                <button
                  onClick={() => router.push("/appointments/new")}
                  className="text-xs text-primary hover:text-primary/80 font-medium transition-colors"
                >
                  Crear primera cita →
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}