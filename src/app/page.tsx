"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Calendar as DayPicker } from "@/components/ui/calendar"
import { Toaster } from "@/components/ui/sonner"
import { toast } from "sonner"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts"
import {
  Home,
  Users,
  Building2,
  CalendarDays,
  Phone,
  MessageCircle,
  Plus,
  Search,
  Filter,
  Download,
  Upload,
  Trash2,
  Bell,
  Image as ImageIcon,
} from "lucide-react"

// Local storage keys (mimicking Hive boxes)
const LEADS_KEY = "leadsBox"
const PROPS_KEY = "propertiesBox"
const VISITS_KEY = "visitsBox"

// Types
type LeadStatus = "new" | "followup" | "converted" | "not_interested"
type PropertyType = "house" | "plot" | "farm" | "commercial"
type PropertyStatus = "available" | "pending" | "sold"

type Lead = {
  id: string
  name: string
  phone: string
  whatsapp?: string
  location?: string
  propertyType?: PropertyType
  budget?: number
  requirement?: string
  status: LeadStatus
  followUpAt?: string | null // ISO
  notes?: string
  createdAt: string
  updatedAt: string
}

type Property = {
  id: string
  title: string
  location?: string
  mapLink?: string
  size?: string // sqft / acres
  price?: number
  type?: PropertyType
  owner?: string
  description?: string
  images?: string[] // data URLs (simulated local paths for web)
  status: PropertyStatus
  createdAt: string
  updatedAt: string
}

type Visit = {
  id: string
  leadId: string
  propertyId?: string
  datetime: string // ISO
  notes?: string
  status?: "upcoming" | "done" | "cancelled"
  createdAt: string
  updatedAt: string
}

// Utils
const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

function loadBox<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function saveBox<T>(key: string, data: T) {
  if (typeof window === "undefined") return
  localStorage.setItem(key, JSON.stringify(data))
}

// Debounce hook
function useDebouncedEffect(effect: () => void, deps: any[], delay = 300) {
  useEffect(() => {
    const h = setTimeout(() => effect(), delay)
    return () => clearTimeout(h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

// Notifications scheduling (simple interval check)
function useReminders(leads: Lead[], visits: Visit[]) {
  useEffect(() => {
    if (typeof window === "undefined") return
    if (!("Notification" in window)) return
    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {})
    }
    const notifiedKey = "notifiedIds"
    const getSet = () => new Set<string>(loadBox<string[]>(notifiedKey, []))
    const setSet = (s: Set<string>) => saveBox(notifiedKey, Array.from(s))

    const interval = setInterval(() => {
      if (Notification.permission !== "granted") return
      const now = Date.now()
      const soon = now + 60 * 60 * 1000 // 1 hour
      const notified = getSet()

      // Lead follow-ups
      leads.forEach((l) => {
        if (!l.followUpAt) return
        const t = new Date(l.followUpAt).getTime()
        const id = `lead_${l.id}_${l.followUpAt}`
        if (t >= now && t <= soon && !notified.has(id)) {
          new Notification("Follow-up Reminder", {
            body: `${l.name} • ${new Date(l.followUpAt).toLocaleString()}`,
          })
          notified.add(id)
        }
      })

      // Visits
      visits.forEach((v) => {
        const t = new Date(v.datetime).getTime()
        const id = `visit_${v.id}`
        if (t >= now && t <= soon && !notified.has(id)) {
          new Notification("Upcoming Visit", {
            body: `${new Date(v.datetime).toLocaleString()}`,
          })
          notified.add(id)
        }
      })

      setSet(notified)
    }, 60_000)

    return () => clearInterval(interval)
  }, [leads, visits])
}

// Export helpers
function exportCSV(filename: string, rows: Record<string, any>[]) {
  const headers = Array.from(
    rows.reduce((set, r) => {
      Object.keys(r).forEach((k) => set.add(k))
      return set
    }, new Set<string>())
  )
  const escape = (v: any) =>
    typeof v === "string"
      ? `"${v.replace(/"/g, '""')}"`
      : v === undefined || v === null
      ? ""
      : Array.isArray(v)
      ? `"${v.join(";")}"`
      : String(v)
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join(
    "\n"
  )
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function exportPrintableHTML(title: string, htmlBody: string, filenameHint: string) {
  const w = window.open("", "_blank")
  if (!w) return
  w.document.write(`<!doctype html><html><head><title>${title}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <style>body{font-family:ui-sans-serif,system-ui; padding:24px;} table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:8px}th{background:#f3f4f6}</style>
  </head><body>${htmlBody}</body></html>`)
  w.document.close()
  w.focus()
  w.print()
  w.document.title = filenameHint
}

function exportBackup(leads: Lead[], properties: Property[], visits: Visit[]) {
  const data = { leads, properties, visits, exportedAt: new Date().toISOString() }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `tn-promoters-backup-${Date.now()}.json`
  a.click()
  URL.revokeObjectURL(url)
}

// Image -> data URL
const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })

// Tabs
type TabKey = "dashboard" | "leads" | "properties" | "calendar"

export default function Page() {
  const [tab, setTab] = useState<TabKey>("dashboard")

  // Boxes state
  const [leads, setLeads] = useState<Lead[]>(() => loadBox<Lead[]>(LEADS_KEY, []))
  const [properties, setProperties] = useState<Property[]>(() => loadBox<Property[]>(PROPS_KEY, []))
  const [visits, setVisits] = useState<Visit[]>(() => loadBox<Visit[]>(VISITS_KEY, []))

  // Persist with debounce (auto-save)
  useDebouncedEffect(() => saveBox(LEADS_KEY, leads), [leads])
  useDebouncedEffect(() => saveBox(PROPS_KEY, properties), [properties])
  useDebouncedEffect(() => saveBox(VISITS_KEY, visits), [visits])

  // Reminders
  useReminders(leads, visits)

  // Derived stats
  const today = new Date()
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

  const todaysFollowups = useMemo(
    () => leads.filter((l) => l.followUpAt && isSameDay(new Date(l.followUpAt), today)).length,
    [leads]
  )
  const activeLeads = useMemo(() => leads.filter((l) => l.status !== "converted" && l.status !== "not_interested").length, [leads])
  const propsBreakdown = useMemo(() => {
    const total = properties.length
    const available = properties.filter((p) => p.status === "available").length
    const pending = properties.filter((p) => p.status === "pending").length
    const sold = properties.filter((p) => p.status === "sold").length
    return { total, available, pending, sold }
  }, [properties])
  const upcomingVisits = useMemo(() => visits.filter((v) => new Date(v.datetime).getTime() > Date.now()).length, [visits])

  // Simple trend data from leads created per day (last 7 days)
  const trendData = useMemo(() => {
    const days = [...Array(7)].map((_, i) => {
      const d = new Date()
      d.setDate(d.getDate() - (6 - i))
      const label = d.toLocaleDateString(undefined, { month: "short", day: "numeric" })
      const count = leads.filter((l) => isSameDay(new Date(l.createdAt), d)).length
      return { day: label, leads: count }
    })
    return days
  }, [leads])

  // Lead CRUD
  const [leadFilter, setLeadFilter] = useState<string>("")
  const [leadStatusFilter, setLeadStatusFilter] = useState<LeadStatus | "all">("all")
  const [editingLead, setEditingLead] = useState<Lead | null>(null)

  const filteredLeads = useMemo(() => {
    const q = leadFilter.trim().toLowerCase()
    return leads
      .filter((l) =>
        (leadStatusFilter === "all" || l.status === leadStatusFilter) &&
        (!q ||
          l.name.toLowerCase().includes(q) ||
          l.phone.includes(q) ||
          (l.location || "").toLowerCase().includes(q) ||
          (l.requirement || "").toLowerCase().includes(q))
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  }, [leads, leadFilter, leadStatusFilter])

  const upsertLead = (data: Partial<Lead>) => {
    if (editingLead) {
      setLeads((prev) =>
        prev.map((l) => (l.id === editingLead.id ? { ...l, ...data, updatedAt: new Date().toISOString() } : l))
      )
      toast.success("Lead updated")
    } else {
      const now = new Date().toISOString()
      const lead: Lead = {
        id: uid(),
        name: data.name || "",
        phone: data.phone || "",
        whatsapp: data.whatsapp || "",
        location: data.location || "",
        propertyType: (data.propertyType as PropertyType) || "plot",
        budget: Number(data.budget || 0),
        requirement: data.requirement || "",
        status: (data.status as LeadStatus) || "new",
        followUpAt: data.followUpAt || null,
        notes: data.notes || "",
        createdAt: now,
        updatedAt: now,
      }
      setLeads((prev) => [lead, ...prev])
      toast.success("Lead added")
    }
    setEditingLead(null)
  }

  const deleteLead = (id: string) => {
    if (!confirm("Delete this lead?")) return
    setLeads((prev) => prev.filter((l) => l.id !== id))
    setVisits((prev) => prev.filter((v) => v.leadId !== id))
    toast.success("Lead deleted")
  }

  // Property CRUD
  const [propFilter, setPropFilter] = useState("")
  const [propTypeFilter, setPropTypeFilter] = useState<PropertyType | "all">("all")
  const [propStatusFilter, setPropStatusFilter] = useState<PropertyStatus | "all">("all")
  const [editingProp, setEditingProp] = useState<Property | null>(null)
  const [propDialogOpen, setPropDialogOpen] = useState(false)

  const filteredProps = useMemo(() => {
    const q = propFilter.trim().toLowerCase()
    return properties
      .filter((p) =>
        (propTypeFilter === "all" || p.type === propTypeFilter) &&
        (propStatusFilter === "all" || p.status === propStatusFilter) &&
        (!q ||
          p.title.toLowerCase().includes(q) ||
          (p.location || "").toLowerCase().includes(q) ||
          String(p.price || "").includes(q))
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  }, [properties, propFilter, propTypeFilter, propStatusFilter])

  const upsertProperty = (data: Partial<Property>) => {
    if (editingProp) {
      setProperties((prev) =>
        prev.map((p) => (p.id === editingProp.id ? { ...p, ...data, updatedAt: new Date().toISOString() } : p))
      )
      toast.success("Property updated")
    } else {
      const now = new Date().toISOString()
      const prop: Property = {
        id: uid(),
        title: data.title || "",
        location: data.location || "",
        mapLink: data.mapLink || "",
        size: data.size || "",
        price: Number(data.price || 0),
        type: (data.type as PropertyType) || "plot",
        owner: data.owner || "",
        description: data.description || "",
        images: (data.images as string[]) || [],
        status: (data.status as PropertyStatus) || "available",
        createdAt: now,
        updatedAt: now,
      }
      setProperties((prev) => [prop, ...prev])
      toast.success("Property added")
    }
    setEditingProp(null)
  }

  const deleteProperty = (id: string) => {
    if (!confirm("Delete this property?")) return
    setProperties((prev) => prev.filter((p) => p.id !== id))
    setVisits((prev) => prev.map((v) => (v.propertyId === id ? { ...v, propertyId: undefined } : v)))
    toast.success("Property deleted")
  }

  // Visits CRUD
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date())
  const dayVisits = useMemo(() => {
    if (!selectedDate) return [] as Visit[]
    return visits
      .filter((v) => isSameDay(new Date(v.datetime), selectedDate))
      .sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime())
  }, [visits, selectedDate])

  const upsertVisit = (data: Partial<Visit>) => {
    const now = new Date().toISOString()
    const visit: Visit = {
      id: data.id || uid(),
      leadId: data.leadId!,
      propertyId: data.propertyId,
      datetime: data.datetime!,
      notes: data.notes || "",
      status: (data.status as Visit["status"]) || "upcoming",
      createdAt: data.id ? (data.createdAt as string) : now,
      updatedAt: now,
    }
    setVisits((prev) => {
      const exists = prev.find((v) => v.id === visit.id)
      if (exists) return prev.map((v) => (v.id === visit.id ? visit : v))
      return [visit, ...prev]
    })
    toast.success("Visit saved")
  }

  const deleteVisit = (id: string) => {
    if (!confirm("Delete this visit?")) return
    setVisits((prev) => prev.filter((v) => v.id !== id))
    toast.success("Visit deleted")
  }

  // Backup/Restore
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const handleRestore = async (file?: File | null) => {
    try {
      const f = file || fileInputRef.current?.files?.[0]
      if (!f) return
      const text = await f.text()
      const data = JSON.parse(text)
      if (data.leads && data.properties && data.visits) {
        setLeads(data.leads)
        setProperties(data.properties)
        setVisits(data.visits)
        toast.success("Backup restored")
      } else {
        toast.error("Invalid backup file")
      }
    } catch (e) {
      toast.error("Failed to restore backup")
    }
  }

  // Renderers
  return (
    <div className="min-h-dvh bg-[var(--background)] text-[var(--foreground)]">
      <Toaster richColors position="top-right" />

      {/* Header */}
      <header className="sticky top-0 z-30 backdrop-blur supports-[backdrop-filter]:bg-white/60 dark:supports-[backdrop-filter]:bg-black/40 border-b border-[var(--border)]">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-[var(--primary)] text-white grid place-items-center shadow-md">
              <Building2 className="size-4" />
            </div>
            <div>
              <div className="text-sm text-muted-foreground">TN Promoters</div>
              <h1 className="text-base font-semibold">Mobile CRM</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => exportBackup(leads, properties, visits)}>
              <Download className="size-4 mr-2" /> Backup
            </Button>
            <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={(e) => handleRestore(e.target.files?.[0] || null)} />
            <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="size-4 mr-2" /> Restore
            </Button>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-4">
        {tab === "dashboard" && (
          <section className="space-y-4 animate-in fade-in slide-in-from-bottom-1">
            <HeroBanner />

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard title="Total Leads" value={leads.length} accent="primary" />
              <StatCard title="Today's Follow-ups" value={todaysFollowups} accent="accent" />
              <StatCard title="Active Leads" value={activeLeads} accent="primary" />
              <StatCard title="Total Properties" value={propsBreakdown.total} accent="accent" />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    Leads Trend (7 days)
                    <span className="text-xs text-muted-foreground">new per day</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ChartContainer
                    config={{
                      leads: { label: "Leads", color: "#1E3A8A" },
                    }}
                    className="h-56"
                  >
                    <ResponsiveContainer>
                      <AreaChart data={trendData}>
                        <defs>
                          <linearGradient id="fillLeads" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#1E3A8A" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#1E3A8A" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="day" stroke="currentColor" />
                        <YAxis allowDecimals={false} stroke="currentColor" />
                        <Area dataKey="leads" stroke="#1E3A8A" fill="url(#fillLeads)" />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <ChartLegend content={<ChartLegendContent />} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </CardContent>
              </Card>

              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Properties Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <ChartContainer
                    config={{ a: { label: "Available", color: "#16a34a" }, p: { label: "Pending", color: "#f59e0b" }, s: { label: "Sold", color: "#ef4444" } }}
                    className="h-56"
                  >
                    <ResponsiveContainer>
                      <BarChart data={[{ name: "Status", a: propsBreakdown.available, p: propsBreakdown.pending, s: propsBreakdown.sold }] }>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="name" stroke="currentColor" />
                        <YAxis allowDecimals={false} stroke="currentColor" />
                        <Bar dataKey="a" fill="#16a34a" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="p" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="s" fill="#ef4444" radius={[6, 6, 0, 0]} />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <ChartLegend content={<ChartLegendContent />} />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Upcoming Visits</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {visits
                      .filter((v) => new Date(v.datetime).getTime() > Date.now())
                      .sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime())
                      .slice(0, 5)
                      .map((v) => (
                        <div key={v.id} className="rounded-md border p-3 flex items-center justify-between">
                          <div>
                            <div className="text-sm font-medium">
                              {new Date(v.datetime).toLocaleString()}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Lead: {leads.find((l) => l.id === v.leadId)?.name || "Unknown"}
                            </div>
                          </div>
                          <Button size="sm" variant="outline" onClick={() => setTab("calendar")}>View</Button>
                        </div>
                      ))}
                    {upcomingVisits === 0 && (
                      <div className="text-sm text-muted-foreground">No upcoming visits</div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <QuickAddLead onAdd={(lead) => setLeads((p) => [lead, ...p])} />

              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Exports</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2 sm:grid-cols-2">
                  <Button variant="outline" onClick={() => exportCSV("leads.csv", leads)}>
                    <Download className="size-4 mr-2" /> Leads CSV
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      exportPrintableHTML(
                        "Leads",
                        `<h1>Leads</h1>${tableHtmlFromRows(leads)}`,
                        "leads.pdf"
                      )
                    }
                  >
                    <Download className="size-4 mr-2" /> Leads PDF
                  </Button>
                  <Button variant="outline" onClick={() => exportCSV("properties.csv", properties)}>
                    <Download className="size-4 mr-2" /> Properties CSV
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      exportPrintableHTML(
                        "Properties",
                        `<h1>Properties</h1>${tableHtmlFromRows(properties)}`,
                        "properties.pdf"
                      )
                    }
                  >
                    <Download className="size-4 mr-2" /> Properties PDF
                  </Button>
                </CardContent>
              </Card>
            </div>
          </section>
        )}

        {tab === "leads" && (
          <section className="space-y-4 animate-in fade-in slide-in-from-bottom-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-56">
                <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Search leads by name, phone, location, requirement"
                  value={leadFilter}
                  onChange={(e) => setLeadFilter(e.target.value)}
                />
              </div>
              <Select value={leadStatusFilter} onValueChange={(v) => setLeadStatusFilter(v as any)}>
                <SelectTrigger className="min-w-40">
                  <SelectValue placeholder="Filter Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="followup">Follow-up</SelectItem>
                  <SelectItem value="converted">Converted</SelectItem>
                  <SelectItem value="not_interested">Not Interested</SelectItem>
                </SelectContent>
              </Select>
              <Dialog open={!!editingLead} onOpenChange={(o) => !o && setEditingLead(null)}>
                <DialogTrigger asChild>
                  <Button className="ml-auto">
                    <Plus className="size-4 mr-2" /> Add Lead
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[85dvh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>{editingLead ? "Edit Lead" : "Add Lead"}</DialogTitle>
                  </DialogHeader>
                  <LeadForm
                    initial={editingLead || undefined}
                    onSubmit={upsertLead}
                  />
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-3">
              {filteredLeads.map((l) => (
                <Card key={l.id} className="shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="flex-1 min-w-52">
                        <div className="flex items-center gap-2">
                          <div className="text-base font-semibold">{l.name || "(No name)"}</div>
                          <span className="text-xs rounded-full px-2 py-0.5 border bg-secondary">
                            {prettyStatus(l.status)}
                          </span>
                        </div>
                        <div className="text-sm text-muted-foreground mt-1">
                          {l.phone && <span className="mr-3">📞 {l.phone}</span>}
                          {l.location && <span className="mr-3">📍 {l.location}</span>}
                          {l.propertyType && <span className="mr-3">🏷️ {prettyType(l.propertyType)}</span>}
                          {l.budget ? <span>💰 ₹{Number(l.budget).toLocaleString()}</span> : null}
                        </div>
                        {l.followUpAt && (
                          <div className="text-xs text-[var(--primary)] mt-1 flex items-center gap-1">
                            <Bell className="size-3" /> Follow-up: {new Date(l.followUpAt).toLocaleString()}
                          </div>
                        )}
                        {l.notes && (
                          <div className="text-xs text-muted-foreground line-clamp-2 mt-1">{l.notes}</div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 ml-auto">
                        {l.phone && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={`tel:${l.phone}`}><Phone className="size-4 mr-1" /> Call</a>
                          </Button>
                        )}
                        {(l.whatsapp || l.phone) && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={`https://wa.me/${(l.whatsapp || l.phone).replace(/\D/g, "")}`} target="_blank">
                              <MessageCircle className="size-4 mr-1" /> WhatsApp
                            </a>
                          </Button>
                        )}
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm">
                              <CalendarDays className="size-4 mr-1" /> Add Visit
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Schedule Visit</DialogTitle>
                            </DialogHeader>
                            <VisitForm
                              initial={{ leadId: l.id, datetime: new Date().toISOString() }}
                              leads={leads}
                              properties={properties}
                              onSubmit={upsertVisit}
                            />
                          </DialogContent>
                        </Dialog>
                        <Button variant="outline" size="sm" onClick={() => setEditingLead(l)}>Edit</Button>
                        <Button variant="destructive" size="sm" onClick={() => deleteLead(l.id)}>
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {filteredLeads.length === 0 && (
                <div className="text-sm text-muted-foreground">No leads found.</div>
              )}
            </div>
          </section>
        )}

        {tab === "properties" && (
          <section className="space-y-4 animate-in fade-in slide-in-from-bottom-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-56">
                <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Search properties by title, location, price"
                  value={propFilter}
                  onChange={(e) => setPropFilter(e.target.value)}
                />
              </div>
              <Select value={propTypeFilter} onValueChange={(v) => setPropTypeFilter(v as any)}>
                <SelectTrigger className="min-w-36">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="house">House</SelectItem>
                  <SelectItem value="plot">Plot</SelectItem>
                  <SelectItem value="farm">Farm</SelectItem>
                  <SelectItem value="commercial">Commercial</SelectItem>
                </SelectContent>
              </Select>
              <Select value={propStatusFilter} onValueChange={(v) => setPropStatusFilter(v as any)}>
                <SelectTrigger className="min-w-36">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="available">Available</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="sold">Sold</SelectItem>
                </SelectContent>
              </Select>
              <Dialog open={!!editingProp} onOpenChange={(o) => !o && setEditingProp(null)}>
                <DialogTrigger asChild>
                  <Button className="ml-auto">
                    <Plus className="size-4 mr-2" /> Add Property
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[85dvh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>{editingProp ? "Edit Property" : "Add Property"}</DialogTitle>
                  </DialogHeader>
                  <PropertyForm
                    initial={editingProp || undefined}
                    onSubmit={upsertProperty}
                  />
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProps.map((p) => (
                <Card key={p.id} className="overflow-hidden shadow-sm">
                  <div className="aspect-[16/9] bg-muted grid place-items-center relative">
                    {p.images && p.images.length > 0 ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0]} alt={p.title} className="w-full h-full object-cover" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt="placeholder"
                        className="w-full h-full object-cover"
                        src={`https://images.unsplash.com/photo-1523217582562-09d0def993a6?q=80&w=1200&auto=format&fit=crop`}
                      />
                    )}
                    <span className="absolute top-2 left-2 text-xs rounded-full bg-black/60 text-white px-2 py-0.5">
                      {prettyPropStatus(p.status)}
                    </span>
                  </div>
                  <CardContent className="p-4">
                    <div className="font-semibold">{p.title || "(Untitled)"}</div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {(p.location || "").trim() ? `📍 ${p.location}` : ""}
                      {p.size ? ` • 📐 ${p.size}` : ""}
                      {p.price ? ` • 💰 ₹${Number(p.price).toLocaleString()}` : ""}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => setEditingProp(p)}>Edit</Button>
                      <Button variant="destructive" size="sm" onClick={() => deleteProperty(p.id)}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {filteredProps.length === 0 && (
              <div className="text-sm text-muted-foreground">No properties found.</div>
            )}
          </section>
        )}

        {tab === "calendar" && (
          <section className="grid gap-4 lg:grid-cols-2 animate-in fade-in slide-in-from-bottom-1">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>Calendar</CardTitle>
              </CardHeader>
              <CardContent className="flex justify-center">
                <DayPicker mode="single" selected={selectedDate} onSelect={(d) => setSelectedDate(d)} className="rounded-md border" />
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>Agenda {selectedDate ? `• ${selectedDate.toDateString()}` : ""}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button className="mb-2"><Plus className="size-4 mr-2" /> Add Visit</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Visit</DialogTitle>
                    </DialogHeader>
                    <VisitForm
                      initial={{ datetime: selectedDate ? new Date(selectedDate.setHours(10, 0, 0, 0)).toISOString() : new Date().toISOString() }}
                      leads={leads}
                      properties={properties}
                      onSubmit={upsertVisit}
                    />
                  </DialogContent>
                </Dialog>

                {dayVisits.length === 0 && (
                  <div className="text-sm text-muted-foreground">No visits for this day.</div>
                )}

                <div className="grid gap-2">
                  {dayVisits.map((v) => (
                    <div key={v.id} className="rounded-md border p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-medium">{new Date(v.datetime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
                          <div className="text-xs text-muted-foreground">
                            Lead: {leads.find((l) => l.id === v.leadId)?.name || "Unknown"}
                            {v.propertyId ? ` • Property: ${properties.find((p) => p.id === v.propertyId)?.title || "N/A"}` : ""}
                          </div>
                          {v.notes && <div className="text-xs mt-1">{v.notes}</div>}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" onClick={() => upsertVisit({ ...v, status: v.status === "done" ? "upcoming" : "done" })}>
                            {v.status === "done" ? "Mark Upcoming" : "Mark Done"}
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => deleteVisit(v.id)}>
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </section>
        )}
      </main>

      {/* Bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border)] bg-white/80 dark:bg-black/60 backdrop-blur">
        <div className="mx-auto max-w-6xl grid grid-cols-4">
          <NavButton icon={Home} label="Dashboard" active={tab === "dashboard"} onClick={() => setTab("dashboard")} />
          <NavButton icon={Users} label="Leads" active={tab === "leads"} onClick={() => setTab("leads")} />
          <NavButton icon={Building2} label="Properties" active={tab === "properties"} onClick={() => setTab("properties")} />
          <NavButton icon={CalendarDays} label="Calendar" active={tab === "calendar"} onClick={() => setTab("calendar")} />
        </div>
      </nav>
    </div>
  )
}

// Components
function NavButton({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: any
  label: string
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center py-2 ${active ? "text-[var(--primary)]" : "text-muted-foreground"}`}
    >
      <Icon className="size-5" />
      <span className="text-[11px] mt-0.5">{label}</span>
    </button>
  )
}

function StatCard({ title, value, accent }: { title: string; value: number | string; accent?: "primary" | "accent" }) {
  return (
    <Card className="shadow-sm overflow-hidden">
      <CardContent className="p-4">
        <div className="text-sm text-muted-foreground">{title}</div>
        <div className="text-2xl font-semibold mt-1">{value}</div>
        <div className={`mt-3 h-1.5 rounded-full ${accent === "accent" ? "bg-[var(--accent)]/70" : "bg-[var(--primary)]/70"}`} />
      </CardContent>
    </Card>
  )
}

function HeroBanner() {
  return (
    <div className="relative overflow-hidden rounded-xl border shadow-sm bg-gradient-to-br from-[#1E3A8A] to-[#0b173d] text-white">
      <div className="absolute inset-0 opacity-25">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="https://images.unsplash.com/photo-1502003148287-a82ef80a6abc?q=80&w=1600&auto=format&fit=crop"
          alt="banner"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="relative p-6 sm:p-8">
        <h2 className="text-xl sm:text-2xl font-semibold">TN Promoters</h2>
        <p className="text-sm sm:text-base text-white/80 max-w-xl mt-1">
          Offline CRM for managing leads, properties, site visits, and follow-ups with beautiful, modern UI.
        </p>
        <div className="mt-4 flex items-center gap-2 text-xs text-white/80">
          <span className="inline-flex items-center gap-1"><Bell className="size-4" /> Notifications</span>
          <span>•</span>
          <span>Auto-save Forms</span>
          <span>•</span>
          <span>Offline Ready</span>
        </div>
      </div>
    </div>
  )
}

function LeadForm({ initial, onSubmit }: { initial?: Lead; onSubmit: (data: Partial<Lead>) => void }) {
  const [form, setForm] = useState<Partial<Lead>>(
    initial || { status: "new", propertyType: "plot" }
  )

  useEffect(() => setForm(initial || { status: "new", propertyType: "plot" }), [initial])

  const set = (k: keyof Lead, v: any) => setForm((prev) => ({ ...prev, [k]: v }))

  return (
    <div className="grid gap-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label>Name</Label>
          <Input value={form.name || ""} onChange={(e) => set("name", e.target.value)} placeholder="Customer name" />
        </div>
        <div>
          <Label>Phone</Label>
          <Input value={form.phone || ""} onChange={(e) => set("phone", e.target.value)} placeholder="10-digit phone" />
        </div>
        <div>
          <Label>WhatsApp</Label>
          <Input value={form.whatsapp || ""} onChange={(e) => set("whatsapp", e.target.value)} placeholder="WhatsApp number" />
        </div>
        <div>
          <Label>Location</Label>
          <Input value={form.location || ""} onChange={(e) => set("location", e.target.value)} placeholder="City/Area" />
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <div>
          <Label>Property Type</Label>
          <Select value={(form.propertyType as any) || "plot"} onValueChange={(v) => set("propertyType", v as PropertyType)}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Choose type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="house">House</SelectItem>
              <SelectItem value="plot">Plot</SelectItem>
              <SelectItem value="farm">Farm</SelectItem>
              <SelectItem value="commercial">Commercial</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Budget (₹)</Label>
          <Input type="number" value={form.budget ?? ""} onChange={(e) => set("budget", Number(e.target.value))} placeholder="e.g. 1000000" />
        </div>
        <div>
          <Label>Status</Label>
          <Select value={(form.status as any) || "new"} onValueChange={(v) => set("status", v as LeadStatus)}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="followup">Follow-up</SelectItem>
              <SelectItem value="converted">Converted</SelectItem>
              <SelectItem value="not_interested">Not Interested</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label>Follow-up Date & Time</Label>
          <Input
            type="datetime-local"
            value={form.followUpAt ? toLocalInputValue(form.followUpAt) : ""}
            onChange={(e) => set("followUpAt", fromLocalInputValue(e.target.value))}
          />
        </div>
        <div>
          <Label>Requirement Details</Label>
          <Input value={form.requirement || ""} onChange={(e) => set("requirement", e.target.value)} placeholder="3BHK, near highway, etc." />
        </div>
      </div>

      <div>
        <Label>Notes</Label>
        <Textarea value={form.notes || ""} onChange={(e) => set("notes", e.target.value)} placeholder="Additional notes" />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button onClick={() => onSubmit(form)}>Save</Button>
      </div>
    </div>
  )
}

function PropertyForm({ initial, onSubmit }: { initial?: Property; onSubmit: (data: Partial<Property>) => void }) {
  const [form, setForm] = useState<Partial<Property>>(initial || { status: "available", type: "plot", images: [] })
  const [uploading, setUploading] = useState(false)
  useEffect(() => setForm(initial || { status: "available", type: "plot", images: [] }), [initial])

  const set = (k: keyof Property, v: any) => setForm((prev) => ({ ...prev, [k]: v }))

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setUploading(true)
    try {
      const list = await Promise.all(Array.from(files).slice(0, 6).map((f) => fileToDataUrl(f)))
      set("images", [...(form.images || []), ...list])
      toast.success("Images added (simulated)")
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="grid gap-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label>Title</Label>
          <Input value={form.title || ""} onChange={(e) => set("title", e.target.value)} placeholder="Property title" />
        </div>
        <div>
          <Label>Location</Label>
          <Input value={form.location || ""} onChange={(e) => set("location", e.target.value)} placeholder="Area / City" />
        </div>
        <div>
          <Label>GPS Map Link</Label>
          <Input value={form.mapLink || ""} onChange={(e) => set("mapLink", e.target.value)} placeholder="Google Maps URL" />
        </div>
        <div>
          <Label>Size</Label>
          <Input value={form.size || ""} onChange={(e) => set("size", e.target.value)} placeholder="e.g. 2400 sqft" />
        </div>
        <div>
          <Label>Price / Budget (₹)</Label>
          <Input type="number" value={form.price ?? ""} onChange={(e) => set("price", Number(e.target.value))} placeholder="e.g. 3500000" />
        </div>
        <div>
          <Label>Type</Label>
          <Select value={(form.type as any) || "plot"} onValueChange={(v) => set("type", v as PropertyType)}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="house">House</SelectItem>
              <SelectItem value="plot">Plot</SelectItem>
              <SelectItem value="farm">Farm</SelectItem>
              <SelectItem value="commercial">Commercial</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label>Owner Details</Label>
          <Input value={form.owner || ""} onChange={(e) => set("owner", e.target.value)} placeholder="Owner name/contact" />
        </div>
        <div>
          <Label>Status</Label>
          <Select value={(form.status as any) || "available"} onValueChange={(v) => set("status", v as PropertyStatus)}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="available">Available</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="sold">Sold</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label>Description</Label>
        <Textarea value={form.description || ""} onChange={(e) => set("description", e.target.value)} placeholder="Describe the property" />
      </div>

      <div className="grid gap-2">
        <Label className="flex items-center gap-2"><ImageIcon className="size-4" /> Photos (max 6)</Label>
        <Input type="file" multiple accept="image/*" onChange={(e) => onFiles(e.target.files)} disabled={uploading} />
        {form.images && form.images.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {form.images.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={src} alt={`img-${i}`} className="w-full h-24 object-cover rounded-md border" />
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button onClick={() => onSubmit(form)}>Save</Button>
      </div>
    </div>
  )
}

function VisitForm({ initial, leads, properties, onSubmit }: { initial?: Partial<Visit>; leads: Lead[]; properties: Property[]; onSubmit: (data: Partial<Visit>) => void }) {
  const [form, setForm] = useState<Partial<Visit>>(initial || {})
  useEffect(() => setForm(initial || {}), [initial])
  const set = (k: keyof Visit, v: any) => setForm((prev) => ({ ...prev, [k]: v }))

  return (
    <div className="grid gap-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label>Customer</Label>
          <Select value={form.leadId || undefined} onValueChange={(v) => set("leadId", v)}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Select lead" /></SelectTrigger>
            <SelectContent>
              {leads.map((l) => (
                <SelectItem key={l.id} value={l.id}>{l.name || l.phone}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Property</Label>
          <Select value={form.propertyId || "none"} onValueChange={(v) => set("propertyId", v === "none" ? undefined : v)}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Optional" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {properties.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label>Date & Time</Label>
          <Input type="datetime-local" value={form.datetime ? toLocalInputValue(form.datetime) : ""} onChange={(e) => set("datetime", fromLocalInputValue(e.target.value))} />
        </div>
        <div>
          <Label>Status</Label>
          <Select value={(form.status as any) || "upcoming"} onValueChange={(v) => set("status", v as any)}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="upcoming">Upcoming</SelectItem>
              <SelectItem value="done">Done</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <Label>Notes</Label>
        <Textarea value={form.notes || ""} onChange={(e) => set("notes", e.target.value)} placeholder="Notes" />
      </div>
      <div className="flex justify-end">
        <Button onClick={() => onSubmit(form)} disabled={!form.leadId || !form.datetime}>Save</Button>
      </div>
    </div>
  )
}

function QuickAddLead({ onAdd }: { onAdd: (l: Lead) => void }) {
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const submit = () => {
    if (!name && !phone) return
    const now = new Date().toISOString()
    const lead: Lead = {
      id: uid(),
      name,
      phone,
      status: "new",
      createdAt: now,
      updatedAt: now,
    }
    onAdd(lead)
    setName("")
    setPhone("")
    toast.success("Lead added quickly")
  }
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle>Quick Add Lead</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid sm:grid-cols-3 gap-2">
          <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Button onClick={submit}><Plus className="size-4 mr-2" /> Add</Button>
        </div>
      </CardContent>
    </Card>
  )
}

// Helpers
function prettyStatus(s: LeadStatus) {
  if (s === "new") return "New"
  if (s === "followup") return "Follow-up"
  if (s === "converted") return "Converted"
  return "Not Interested"
}
function prettyType(t?: PropertyType) {
  if (!t) return ""
  return t[0].toUpperCase() + t.slice(1)
}
function prettyPropStatus(s: PropertyStatus) {
  return s[0].toUpperCase() + s.slice(1)
}

function toLocalInputValue(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, "0")
  const yyyy = d.getFullYear()
  const mm = pad(d.getMonth() + 1)
  const dd = pad(d.getDate())
  const hh = pad(d.getHours())
  const mi = pad(d.getMinutes())
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`
}
function fromLocalInputValue(v: string) {
  if (!v) return ""
  const d = new Date(v)
  return d.toISOString()
}

function tableHtmlFromRows(rows: Record<string, any>[]) {
  if (!rows.length) return "<p>No data</p>"
  const headers = Array.from(
    rows.reduce((set, r) => {
      Object.keys(r).forEach((k) => set.add(k))
      return set
    }, new Set<string>())
  )
  const esc = (v: any) =>
    v === null || v === undefined
      ? ""
      : Array.isArray(v)
      ? v.join("; ")
      : typeof v === "object"
      ? JSON.stringify(v)
      : String(v)
  return `<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${headers.map((h) => `<td>${esc(r[h])}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>`
}