"use client"

import { useState, useEffect, useCallback } from "react"
import { cn } from "@/lib/utils"
import { X, Calendar, Clock, User, FileText, Tag, Timer, CheckCircle2, XCircle, CalendarClock, Loader2 } from "lucide-react"

interface Appointment {
  id?: number
  title: string
  description?: string | null
  client_name: string
  start_time: string
  end_time: string
  status: string
  notes?: string | null
}

interface AppointmentModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (appointment: Appointment) => void
  appointment?: Appointment | null
  authToken?: string
}

const STATUS_OPTIONS = [
  {
    value: "scheduled",
    label: "Programada",
    icon: CalendarClock,
    color: "text-primary",
    bg: "bg-primary/10 border-primary/30",
  },
  {
    value: "completed",
    label: "Completada",
    icon: CheckCircle2,
    color: "text-emerald-400",
    bg: "bg-emerald-500/10 border-emerald-500/30",
  },
  {
    value: "cancelled",
    label: "Cancelada",
    icon: XCircle,
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/30",
  },
]

function formatDateForInput(isoString: string): string {
  if (!isoString) return ""
  const d = new Date(isoString)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function formatTimeForInput(isoString: string): string {
  if (!isoString) return ""
  const d = new Date(isoString)
  const hours = String(d.getHours()).padStart(2, "0")
  const minutes = String(d.getMinutes()).padStart(2, "0")
  return `${hours}:${minutes}`
}

function getDurationMinutes(start: string, end: string): number {
  if (!start || !end) return 30
  const diff = new Date(end).getTime() - new Date(start).getTime()
  return Math.max(15, Math.round(diff / 60000))
}

function buildISOFromDateTimeDuration(
  dateStr: string,
  timeStr: string,
  durationMinutes: number
): { start: string; end: string } {
  if (!dateStr || !timeStr) return { start: "", end: "" }
  const start = new Date(`${dateStr}T${timeStr}:00`)
  const end = new Date(start.getTime() + durationMinutes * 60000)
  return { start: start.toISOString(), end: end.toISOString() }
}

export default function AppointmentModal({
  isOpen,
  onClose,
  onSuccess,
  appointment,
  authToken,
}: AppointmentModalProps) {
  const isEditing = !!appointment?.id

  const [form, setForm] = useState({
    title: "",
    description: "",
    patient_name: "",
    date: "",
    time: "",
    duration: 30,
    status: "scheduled",
  })

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      if (appointment) {
        setForm({
          title: appointment.title || "",
          description: appointment.description || "",
          patient_name: appointment.client_name || "",
          date: formatDateForInput(appointment.start_time),
          time: formatTimeForInput(appointment.start_time),
          duration: getDurationMinutes(appointment.start_time, appointment.end_time),
          status: appointment.status || "scheduled",
        })
      } else {
        const now = new Date()
        now.setMinutes(Math.ceil(now.getMinutes() / 15) * 15, 0, 0)
        setForm({
          title: "",
          description: "",
          patient_name: "",
          date: formatDateForInput(now.toISOString()),
          time: formatTimeForInput(now.toISOString()),
          duration: 30,
          status: "scheduled",
        })
      }
      setErrors({})
      setSubmitError(null)
    }
  }, [isOpen, appointment])

  const handleClose = useCallback(() => {
    if (!isSubmitting) onClose()
  }, [isSubmitting, onClose])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose()
    }
    if (isOpen) document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [isOpen, handleClose])

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
    }
  }, [isOpen])

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!form.title.trim()) newErrors.title = "El título es requerido"
    else if (form.title.trim().length < 3) newErrors.title = "Mínimo 3 caracteres"
    if (!form.patient_name.trim()) newErrors.patient_name = "El nombre del paciente es requerido"
    else if (form.patient_name.trim().length < 2) newErrors.patient_name = "Mínimo 2 caracteres"
    if (!form.date) newErrors.date = "La fecha es requerida"
    if (!form.time) newErrors.time = "La hora es requerida"
    if (form.duration < 5) newErrors.duration = "Mínimo 5 minutos"
    if (form.duration > 480) newErrors.duration = "Máximo 480 minutos (8 horas)"
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleChange = (field: string, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }))
    if (submitError) setSubmitError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setIsSubmitting(true)
    setSubmitError(null)

    const { start, end } = buildISOFromDateTimeDuration(form.date, form.time, form.duration)

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      client_name: form.patient_name.trim(),
      start_time: start,
      end_time: end,
      status: form.status,
    }

    try {
      const url = isEditing
        ? `/api/appointments/${appointment!.id}`
        : "/api/appointments"
      const method = isEditing ? "PUT" : "POST"

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      }
      if (authToken) headers["Authorization"] = `Bearer ${authToken}`

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data?.detail || `Error ${res.status}: ${res.statusText}`)
      }

      const result: Appointment = await res.json()
      onSuccess(result)
      onClose()
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : "Error al guardar la cita. Intenta de nuevo."
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen) return null

  const selectedStatus = STATUS_OPTIONS.find((s) => s.value === form.status)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Modal Panel */}
      <div
        className={cn(
          "relative w-full max-w-lg",
          "rounded-2xl border border-border bg-card shadow-2xl",
          "animate-in fade-in slide-in-from-bottom-4 duration-300",
          "flex flex-col max-h-[90vh]"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20">
              <CalendarClock className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2
                id="modal-title"
                className="text-lg font-semibold text-foreground leading-tight"
              >
                {isEditing ? "Editar Cita" : "Nueva Cita"}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isEditing
                  ? "Actualiza los detalles de la cita"
                  : "Completa los datos para agendar"}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={isSubmitting}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-lg",
              "text-muted-foreground hover:text-foreground",
              "hover:bg-muted border border-transparent hover:border-border",
              "transition-all duration-150 active:scale-95",
              "disabled:opacity-50 disabled:cursor-not-allowed"
            )}
            aria-label="Cerrar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-6 py-5">
          <form id="appointment-form" onSubmit={handleSubmit} noValidate>
            <div className="space-y-5">

              {/* Global Error */}
              {submitError && (
                <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 animate-in fade-in duration-200">
                  <XCircle className="h-4 w-4 text-red-400 mt-0.5 shrink-0" />
                  <p className="text-sm text-red-400">{submitError}</p>
                </div>
              )}

              {/* Title */}
              <div className="space-y-1.5">
                <label
                  htmlFor="title"
                  className="flex items-center gap-2 text-sm font-medium text-foreground"
                >
                  <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                  Título
                  <span className="text-red-400">*</span>
                </label>
                <input
                  id="title"
                  type="text"
                  value={form.title}
                  onChange={(e) => handleChange("title", e.target.value)}
                  placeholder="Ej: Consulta de revisión anual"
                  disabled={isSubmitting}
                  className={cn(
                    "w-full rounded-lg border bg-background px-3 py-2.5 text-sm text-foreground",
                    "placeholder:text-muted-foreground/60",
                    "focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60",
                    "disabled:opacity-60 disabled:cursor-not-allowed",
                    "transition-all duration-150",
                    errors.title
                      ? "border-red-500/60 focus:ring-red-500/30"
                      : "border-border hover:border-border/80"
                  )}
                />
                {errors.title && (
                  <p className="text-xs text-red-400 flex items-center gap-1 animate-in fade-in duration-150">
                    <XCircle className="h-3 w-3" />
                    {errors.title}
                  </p>
                )}
              </div>

              {/* Patient Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="patient_name"
                  className="flex items-center gap-2 text-sm font-medium text-foreground"
                >
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                  Nombre del Paciente
                  <span className="text-red-400">*</span>
                </label>
                <input
                  id="patient_name"
                  type="text"
                  value={form.patient_name}
                  onChange={(e) => handleChange("patient_name", e.target.value)}
                  placeholder="Nombre completo del paciente"
                  disabled={isSubmitting}
                  className={cn(
                    "w-full rounded-lg border bg-background px-3 py-2.5 text-sm text-foreground",
                    "placeholder:text-muted-foreground/60",
                    "focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60",
                    "disabled:opacity-60 disabled:cursor-not-allowed",
                    "transition-all duration-150",
                    errors.patient_name
                      ? "border-red-500/60 focus:ring-red-500/30"
                      : "border-border hover:border-border/80"
                  )}
                />
                {errors.patient_name && (
                  <p className="text-xs text-red-400 flex items-center gap-1 animate-in fade-in duration-150">
                    <XCircle className="h-3 w-3" />
                    {errors.patient_name}
                  </p>
                )}
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label
                  htmlFor="description"
                  className="flex items-center gap-2 text-sm font-medium text-foreground"
                >
                  <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                  Descripción
                  <span className="text-xs text-muted-foreground font-normal">(opcional)</span>
                </label>
                <textarea
                  id="description"
                  value={form.description}
                  onChange={(e) => handleChange("description", e.target.value)}
                  placeholder="Motivo de la consulta, notas adicionales..."
                  disabled={isSubmitting}
                  rows={3}
                  className={cn(
                    "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground",
                    "placeholder:text-muted-foreground/60",
                    "focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60",
                    "disabled:opacity-60 disabled:cursor-not-allowed",
                    "resize-none transition-all duration-150",
                    "hover:border-border/80"
                  )}
                />
              </div>

              {/* Date & Time Row */}
              <div className="grid grid-cols-2 gap-4">
                {/* Date */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="date"
                    className="flex items-center gap-2 text-sm font-medium text-foreground"
                  >
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    Fecha
                    <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="date"
                    type="date"
                    value={form.date}
                    onChange={(e) => handleChange("date", e.target.value)}
                    disabled={isSubmitting}
                    className={cn(
                      "w-full rounded-lg border bg-background px-3 py-2.5 text-sm text-foreground",
                      "focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60",
                      "disabled:opacity-60 disabled:cursor-not-allowed",
                      "transition-all duration-150 [color-scheme:dark]",
                      errors.date
                        ? "border-red-500/60 focus:ring-red-500/30"
                        : "border-border hover:border-border/80"
                    )}
                  />
                  {errors.date && (
                    <p className="text-xs text-red-400 flex items-center gap-1 animate-in fade-in duration-150">
                      <XCircle className="h-3 w-3" />
                      {errors.date}
                    </p>
                  )}
                </div>

                {/* Time */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="time"
                    className="flex items-center gap-2 text-sm font-medium text-foreground"
                  >
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    Hora
                    <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="time"
                    type="time"
                    value={form.time}
                    onChange={(e) => handleChange("time", e.target.value)}
                    disabled={isSubmitting}
                    className={cn(
                      "w-full rounded-lg border bg-background px-3 py-2.5 text-sm text-foreground",
                      "focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60",
                      "disabled:opacity-60 disabled:cursor-not-allowed",
                      "transition-all duration-150 [color-scheme:dark]",
                      errors.time
                        ? "border-red-500/60 focus:ring-red-500/30"
                        : "border-border hover:border-border/80"
                    )}
                  />
                  {errors.time && (
                    <p className="text-xs text-red-400 flex items-center gap-1 animate-in fade-in duration-150">
                      <XCircle className="h-3 w-3" />
                      {errors.time}
                    </p>
                  )}
                </div>
              </div>

              {/* Duration */}
              <div className="space-y-1.5">
                <label
                  htmlFor="duration"
                  className="flex items-center gap-2 text-sm font-medium text-foreground"
                >
                  <Timer className="h-3.5 w-3.5 text-muted-foreground" />
                  Duración (minutos)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="duration"
                    type="number"
                    min={5}
                    max={480}
                    step={5}
                    value={form.duration}
                    onChange={(e) => handleChange("duration", parseInt(e.target.value) || 30)}
                    disabled={isSubmitting}
                    className={cn(
                      "w-32 rounded-lg border bg-background px-3 py-2.5 text-sm text-foreground",
                      "focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60",
                      "disabled:opacity-60 disabled:cursor-not-allowed",
                      "transition-all duration-150",
                      errors.duration
                        ? "border-red-500/60 focus:ring-red-500/30"
                        : "border-border hover:border-border/80"
                    )}
                  />
                  {/* Quick duration presets */}
                  <div className="flex gap-1.5 flex-wrap">
                    {[15, 30, 45, 60].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleChange("duration", preset)}
                        disabled={isSubmitting}
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-medium border transition-all duration-150",
                          "active:scale-95 disabled:opacity-50",
                          form.duration === preset
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                        )}
                      >
                        {preset}m
                      </button>
                    ))}
                  </div>
                </div>
                {form.date && form.time && (
                  <p className="text-xs text-muted-foreground">
                    Finaliza a las{" "}
                    <span className="text-foreground font-medium">
                      {(() => {
                        const { end } = buildISOFromDateTimeDuration(
                          form.date,
                          form.time,
                          form.duration
                        )
                        return end ? formatTimeForInput(end) : "--:--"
                      })()}
                    </span>
                  </p>
                )}
                {errors.duration && (
                  <p className="text-xs text-red-400 flex items-center gap-1 animate-in fade-in duration-150">
                    <XCircle className="h-3 w-3" />
                    {errors.duration}
                  </p>
                )}
              </div>

              {/* Status */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium text-foreground">
                  Estado
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {STATUS_OPTIONS.map((option) => {
                    const Icon = option.icon
                    const isSelected = form.status === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => handleChange("status", option.value)}
                        disabled={isSubmitting}
                        className={cn(
                          "flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3",
                          "transition-all duration-150 active:scale-95",
                          "disabled:opacity-50 disabled:cursor-not-allowed",
                          isSelected
                            ? cn(option.bg, "shadow-sm")
                            : "border-border bg-muted/40 hover:bg-muted hover:border-border/80"
                        )}
                        aria-pressed={isSelected}
                      >
                        <Icon
                          className={cn(
                            "h-4 w-4 transition-colors",
                            isSelected ? option.color : "text-muted-foreground"
                          )}
                        />
                        <span
                          className={cn(
                            "text-xs font-medium transition-colors",
                            isSelected ? option.color : "text-muted-foreground"
                          )}
                        >
                          {option.label}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-border shrink-0">
          <div className="flex items-center gap-2">
            {selectedStatus && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border",
                  selectedStatus.bg,
                  selectedStatus.color
                )}
              >
                <selectedStatus.icon className="h-3 w-3" />
                {selectedStatus.label}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className={cn(
                "rounded-lg border border-border bg-muted px-4 py-2 text-sm font-medium text-muted-foreground",
                "hover:bg-muted/80 hover:text-foreground hover:border-border/80",
                "active:scale-95 transition-all duration-150",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="appointment-form"
              disabled={isSubmitting}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground",
                "hover:bg-primary/90 active:scale-95 transition-all duration-150",
                "disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
              )}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isEditing ? "Actualizando..." : "Guardando..."}
                </>
              ) : (
                <>
                  {isEditing ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Actualizar Cita
                    </>
                  ) : (
                    <>
                      <CalendarClock className="h-4 w-4" />
                      Agendar Cita
                    </>
                  )}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}