"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { cn } from "@/lib/utils"

interface Appointment {
  id: number
  title: string
  client_name: string
  client_email?: string
  client_phone?: string
  start_time: string
  end_time: string
  status: string
  description?: string
  notes?: string
}

interface AppointmentModalProps {
  isOpen: boolean
  onClose: () => void
  appointment?: Appointment | null
  onSuccess: () => void
}

const STATUS_CONFIG: Record<string, { label: string; classes: string }> = {
  pending: {
    label: "Pendiente",
    classes: "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20",
  },
  confirmed: {
    label: "Confirmada",
    classes: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
  },
  cancelled: {
    label: "Cancelada",
    classes: "bg-red-500/10 text-red-400 border border-red-500/20",
  },
  completed: {
    label: "Completada",
    classes: "bg-primary/10 text-primary border border-primary/20",
  },
}

function AppointmentModal({ isOpen, onClose, appointment, onSuccess }: AppointmentModalProps) {
  const { token } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [form, setForm] = useState({
    title: "",
    description: "",
    client_name: "",
    client_email: "",
    client_phone: "",
    start_time: "",
    end_time: "",
    status: "pending",
    notes: "",
  })

  useEffect(() => {
    if (appointment) {
      const toLocalInput = (iso: string) => {
        const d = new Date(iso)
        const offset = d.getTimezoneOffset()
        const local = new Date(d.getTime() - offset * 60000)
        return local.toISOString().slice(0, 16)
      }
      setForm({
        title: appointment.title || "",
        description: appointment.description || "",
        client_name: appointment.client_name || "",
        client_email: appointment.client_email || "",
        client_phone: appointment.client_phone || "",
        start_time: appointment.start_time ? toLocalInput(appointment.start_time) : "",
        end_time: appointment.end_time ? toLocalInput(appointment.end_time) : "",
        status: appointment.status || "pending",
        notes: appointment.notes || "",
      })
    } else {
      const now = new Date()
      const offset = now.getTimezoneOffset()
      const local = new Date(now.getTime() - offset * 60000)
      const start = local.toISOString().slice(0, 16)
      const endDate = new Date(now.getTime() - offset * 60000 + 60 * 60000)
      const end = endDate.toISOString().slice(0, 16)
      setForm({
        title: "",
        description: "",
        client_name: "",
        client_email: "",
        client_phone: "",
        start_time: start,
        end_time: end,
        status: "pending",
        notes: "",
      })
    }
    setError("")
  }, [appointment, isOpen])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    try {
      const payload = {
        ...form,
        start_time: new Date(form.start_time).toISOString(),
        end_time: new Date(form.end_time).toISOString(),
      }
      const url = appointment
        ? `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/appointments/${appointment.id}`
        : `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/appointments`
      const method = appointment ? "PUT" : "POST"
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.detail || "Error al guardar la cita")
      }
      onSuccess()
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error inesperado")
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-2xl animate-in fade-in slide-in-from-bottom-4 duration-300 rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              {appointment ? "Editar Cita" : "Nueva Cita"}
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {appointment ? "Actualiza los detalles de la cita" : "Completa los datos para crear una nueva cita"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-4 py-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Título <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ej: Consulta general"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Nombre del paciente <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                value={form.client_name}
                onChange={(e) => setForm({ ...form, client_name: e.target.value })}
                placeholder="Nombre completo"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Estado</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
              >
                <option value="pending">Pendiente</option>
                <option value="confirmed">Confirmada</option>
                <option value="completed">Completada</option>
                <option value="cancelled">Cancelada</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Email</label>
              <input
                type="email"
                value={form.client_email}
                onChange={(e) => setForm({ ...form, client_email: e.target.value })}
                placeholder="paciente@email.com"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Teléfono</label>
              <input
                type="tel"
                value={form.client_phone}
                onChange={(e) => setForm({ ...form, client_phone: e.target.value })}
                placeholder="+34 600 000 000"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Fecha y hora inicio <span className="text-red-400">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Fecha y hora fin <span className="text-red-400">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-foreground mb-1.5">Descripción</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Descripción opcional de la cita..."
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors resize-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-foreground mb-1.5">Notas internas</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Notas privadas sobre la cita..."
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors resize-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors active:scale-95"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg px-5 py-2 text-sm font-medium bg-primary text-primary-foreground hover:opacity-90 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {loading && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              {loading ? "Guardando..." : appointment ? "Actualizar cita" : "Crear cita"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function DeleteConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  appointmentTitle,
  loading,
}: {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  appointmentTitle: string
  loading: boolean
}) {
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-2xl border border-border bg-card shadow-2xl p-6 space-y-4">
        <div className="flex items-center gap-4">
          <div className="flex-shrink-0 rounded-full bg-red-500/10 p-3">
            <svg className="h-6 w-6 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </div>
          <div>
            <h3 className="font-semibold text-foreground">Eliminar cita</h3>
            <p className="text-sm text-muted-foreground mt-0.5">
              ¿Estás seguro de eliminar <span className="font-medium text-foreground">"{appointmentTitle}"</span>? Esta acción no se puede deshacer.
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors active:scale-95"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="rounded-lg px-4 py-2 text-sm font-medium bg-red-500 text-white hover:bg-red-600 transition-colors active:scale-95 disabled:opacity-50 flex items-center gap-2"
          >
            {loading && (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            )}
            {loading ? "Eliminando..." : "Eliminar cita"}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AppointmentsPage() {
  const { token, user, logout } = useAuth()
  const router = useRouter()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [modalOpen, setModalOpen] = useState(false)
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null)
  const [deleteModal, setDeleteModal] = useState<{ open: boolean; appointment: Appointment | null }>({ open: false, appointment: null })
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [page, setPage] = useState(1)
  const perPage = 10

  useEffect(() => {
    if (!token) {
      router.push("/login")
    }
  }, [token, router])

  const fetchAppointments = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/appointments?limit=200`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      if (res.status === 401) {
        logout()
        router.push("/login")
        return
      }
      if (!res.ok) throw new Error("Error al cargar citas")
      const data = await res.json()
      setAppointments(Array.isArray(data) ? data : data.items || [])
    } catch {
      setAppointments([])
    } finally {
      setLoading(false)
    }
  }, [token, logout, router])

  useEffect(() => {
    fetchAppointments()
  }, [fetchAppointments])

  const handleDelete = async () => {
    if (!deleteModal.appointment || !token) return
    setDeleteLoading(true)
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/appointments/${deleteModal.appointment.id}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
      )
      if (!res.ok) throw new Error("Error al eliminar")
      setDeleteModal({ open: false, appointment: null })
      fetchAppointments()
    } catch {
      // silent
    } finally {
      setDeleteLoading(false)
    }
  }

  const filtered = appointments.filter((apt) => {
    const matchSearch =
      apt.title.toLowerCase().includes(search.toLowerCase()) ||
      apt.client_name.toLowerCase().includes(search.toLowerCase()) ||
      (apt.client_email || "").toLowerCase().includes(search.toLowerCase())
    const matchStatus = statusFilter === "all" || apt.status === statusFilter
    return matchSearch && matchStatus
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const paginated = filtered.slice((page - 1) * perPage, page * perPage)

  const formatDateTime = (iso: string) => {
    const d = new Date(iso)
    return d.toLocaleString("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const formatTime = (iso: string) => {
    return new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })
  }

  const stats = {
    total: appointments.length,
    pending: appointments.filter((a) => a.status === "pending").length,
    confirmed: appointments.filter((a) => a.status === "confirmed").length,
    today: appointments.filter((a) => {
      const d = new Date(a.start_time)
      const now = new Date()
      return d.toDateString() === now.toDateString()
    }).length,
  }

  if (!token) return null

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary">
                <svg className="h-5 w-5 text-primary-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <span className="font-bold text-foreground text-lg leading-none">AgendaCitas</span>
                <p className="text-xs text-muted-foreground leading-none mt-0.5">Panel de administración</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-2 rounded-full bg-muted px-3 py-1.5">
                <img
                  src="https://picsum.photos/seed/adminuser/32/32"
                  alt="Avatar del administrador"
                  className="w-6 h-6 rounded-full object-cover"
                />
                <span className="text-sm font-medium text-foreground">{user?.username || "admin"}</span>
                <span className="rounded-full bg-primary/20 text-primary text-xs px-2 py-0.5 font-medium">Admin</span>
              </div>
              <button
                onClick={() => { logout(); router.push("/login") }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors active:scale-95"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* Page title */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Citas</h1>
            <p className="text-muted-foreground mt-1">Gestiona todas las citas y reservas de tus pacientes</p>
          </div>
          <button
            onClick={() => { setEditingAppointment(null); setModalOpen(true) }}
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-semibold text-sm bg-primary text-primary-foreground hover:opacity-90 transition-all active:scale-95 shadow-lg shadow-primary/20"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
            Nueva cita
          </button>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total citas", value: stats.total, icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2", color: "text-primary" },
            { label: "Hoy", value: stats.today, icon: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z", color: "text-blue-400" },
            { label: "Pendientes", value: stats.pending, icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z", color: "text-yellow-400" },
            { label: "Confirmadas", value: stats.confirmed, icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z", color: "text-emerald-400" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-border bg-card p-5 shadow-sm hover:shadow-md transition-all hover:scale-[1.02] duration-200"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="text-3xl font-bold text-foreground mt-1">{stat.value}</p>
                </div>
                <div className={cn("rounded-xl p-2.5 bg-muted", stat.color)}>
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={stat.icon} />
                  </svg>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Buscar por título, paciente o email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              className="w-full rounded-lg border border-border bg-card pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
            className="rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors min-w-[160px]"
          >
            <option value="all">Todos los estados</option>
            <option value="pending">Pendiente</option>
            <option value="confirmed">Confirmada</option>
            <option value="completed">Completada</option>
            <option value="cancelled">Cancelada</option>
          </select>
          {(search || statusFilter !== "all") && (
            <button
              onClick={() => { setSearch(""); setStatusFilter("all"); setPage(1) }}
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors active:scale-95 flex items-center gap-1.5 border border-border"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              Limpiar
            </button>
          )}
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center space-y-4">
                <svg className="h-8 w-8 animate-spin text-primary mx-auto" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <p className="text-sm text-muted-foreground">Cargando citas...</p>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
              <div className="rounded-full bg-muted p-5 mb-4">
                <svg className="h-10 w-10 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="font-semibold text-foreground text-lg">
                {search || statusFilter !== "all" ? "Sin resultados" : "No hay citas aún"}
              </h3>
              <p className="text-muted-foreground text-sm mt-1 max-w-xs">
                {search || statusFilter !== "all"
                  ? "Prueba con otros filtros de búsqueda"
                  : "Crea tu primera cita haciendo clic en el botón Nueva cita"}
              </p>
              {!search && statusFilter === "all" && (
                <button
                  onClick={() => { setEditingAppointment(null); setModalOpen(true) }}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium bg-primary text-primary-foreground hover:opacity-90 transition-all active:scale-95"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                  </svg>
                  Nueva cita
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      <th className="px-6 py-3.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Cita</th>
                      <th className="px-6 py-3.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Paciente</th>
                      <th className="px-6 py-3.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Fecha y hora</th>
                      <th className="px-6 py-3.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Duración</th>
                      <th className="px-6 py-3.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Estado</th>
                      <th className="px-6 py-3.5 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginated.map((apt, idx) => {
                      const duration = Math.round(
                        (new Date(apt.end_time).getTime() - new Date(apt.start_time).getTime()) / 60000
                      )
                      const statusCfg = STATUS_CONFIG[apt.status] || {
                        label: apt.status,
                        classes: "bg-muted text-muted-foreground border border-border",
                      }
                      return (
                        <tr
                          key={apt.id}
                          className="hover:bg-muted/30 transition-colors group"
                          style={{ animationDelay: `${idx * 30}ms` }}
                        >
                          <td className="px-6 py-4">
                            <div className="font-medium text-foreground">{apt.title}</div>
                            {apt.description && (
                              <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1 max-w-[200px]">
                                {apt.description}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2.5">
                              <img
                                src={`https://picsum.photos/seed/${apt.client_name.replace(/\s+/g, "")}/40/40`}
                                alt={`Avatar de ${apt.client_name}`}
                                className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                              />
                              <div>
                                <div className="font-medium text-foreground">{apt.client_name}</div>
                                {apt.client_email && (
                                  <div className="text-xs text-muted-foreground">{apt.client_email}</div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-medium text-foreground">{formatDateTime(apt.start_time)}</div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              hasta {formatTime(apt.end_time)}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-muted-foreground">
                              {duration >= 60
                                ? `${Math.floor(duration / 60)}h ${duration % 60 > 0 ? `${duration % 60}m` : ""}`
                                : `${duration}m`}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", statusCfg.classes)}>
                              {statusCfg.label}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => { setEditingAppointment(apt); setModalOpen(true) }}
                                className="rounded-lg p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors active:scale-95"
                                title="Editar cita"
                              >
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => setDeleteModal({ open: true, appointment: apt })}
                                className="rounded-lg p-2 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors active:scale-95"
                                title="Eliminar cita"
                              >
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-border">
                {paginated.map((apt) => {
                  const statusCfg = STATUS_CONFIG[apt.status] || {
                    label: apt.status,
                    classes: "bg-muted text-muted-foreground border border-border",
                  }
                  return (
                    <div key={apt.id} className="p-4 space-y-3 hover:bg-muted/20 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground truncate">{apt.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{formatDateTime(apt.start_time)}</p>
                        </div>
                        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium flex-shrink-0", statusCfg.classes)}>
                          {statusCfg.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <img
                          src={`https://picsum.photos/seed/${apt.client_name.replace(/\s+/g, "")}/40/40`}
                          alt={`Avatar de ${apt.client_name}`}
                          className="w-7 h-7 rounded-full object-cover"
                        />
                        <div>
                          <span className="text-sm font-medium text-foreground">{apt.client_name}</span>
                          {apt.client_phone && (
                            <span className="text-xs text-muted-foreground ml-2">{apt.client_phone}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => { setEditingAppointment(apt); setModalOpen(true) }}
                          className="flex-1 rounded-lg py-1.5 text-xs font-medium border border-border text-foreground hover:bg-muted transition-colors active:scale-95 flex items-center justify-center gap-1.5"
                        >
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          Editar
                        </button>
                        <button
                          onClick={() => setDeleteModal({ open: true, appointment: apt })}
                          className="flex-1 rounded-lg py-1.5 text-xs font-medium border border-red-500/20 text-red-400 hover:bg-red-500/10 transition-colors active:scale-95 flex items-center justify-center gap-1.5"
                        >
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          Eliminar
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/20">
                  <p className="text-sm text-muted-foreground">
                    Mostrando{" "}
                    <span className="font-medium text-foreground">
                      {(page - 1) * perPage + 1}–{Math.min(page * perPage, filtered.length)}
                    </span>{" "}
                    de{" "}
                    <span className="font-medium text-foreground">{filtered.length}</span> citas
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPage(Math.max(1, page - 1))}
                      disabled={page === 1}
                      className="rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let p = i + 1
                      if (totalPages > 5) {
                        if (page <= 3) p = i + 1
                        else if (page >= totalPages - 2) p = totalPages - 4 + i
                        else p = page - 2 + i
                      }
                      return (
                        <button
                          key={p}
                          onClick={() => setPage(p)}
                          className={cn(
                            "rounded-lg w-8 h-8 text-sm font-medium transition-colors active:scale-95",
                            page === p
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted"
                          )}
                        >
                          {p}
                        </button>
                      )
                    })}
                    <button
                      onClick={() => setPage(Math.min(totalPages, page + 1))}
                      disabled={page === totalPages}
                      className="rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer results count when no pagination */}
        {!loading && filtered.length > 0 && totalPages <= 1 && (
          <p className="text-center text-sm text-muted-foreground">
            {filtered.length} {filtered.length === 1 ? "cita encontrada" : "citas encontradas"}
          </p>
        )}
      </main>

      <AppointmentModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditingAppointment(null) }}
        appointment={editingAppointment}
        onSuccess={fetchAppointments}
      />

      <DeleteConfirmModal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, appointment: null })}
        onConfirm={handleDelete}
        appointmentTitle={deleteModal.appointment?.title || ""}
        loading={deleteLoading}
      />
    </div>
  )
}