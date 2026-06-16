"use client";

import { useEffect, useMemo, useState } from "react";
import { api, downloadFile } from "@/lib/api";
import type {
  AnyRecord,
  BatchStatus,
  DashboardData,
  ReportItem,
  ScheduledJob,
  SmtpConfig,
} from "@/lib/types/bulk-email";

type TabKey = "overview" | "smtp" | "send" | "reports" | "jobs";

const TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "smtp", label: "SMTP Config" },
  { key: "send", label: "Send" },
  { key: "reports", label: "Reports" },
  { key: "jobs", label: "Jobs" },
];

const emptySmtpForm = {
  name: "",
  host: "",
  port: 587,
  secure: false,
  username: "",
  password: "",
  fromEmail: "",
};

const emptySendForm = {
  to: "",
  subject: "",
  message: "",
};

const emptyNotificationForm = {
  email: "",
  message: "",
};

function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function readNumber(source: AnyRecord | null | undefined, keys: string[], fallback = 0) {
  if (!source) return fallback;
  for (const key of keys) {
    const raw = source[key];
    const num = Number(raw);
    if (!Number.isNaN(num)) return num;
  }
  return fallback;
}

function readString(source: AnyRecord | null | undefined, keys: string[], fallback = "-") {
  if (!source) return fallback;
  for (const key of keys) {
    const raw = source[key];
    if (typeof raw === "string" && raw.trim()) return raw;
    if (typeof raw === "number") return String(raw);
  }
  return fallback;
}

function getId(item: AnyRecord) {
  return item?.id ?? item?.configId ?? item?._id ?? item?.jobId ?? "";
}

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        {value}
      </p>
      {hint ? <p className="mt-2 text-sm text-slate-500">{hint}</p> : null}
    </div>
  );
}

function SectionCard({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          {description ? (
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Input({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </span>
      <input
        {...props}
        className={`w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${props.className ?? ""}`}
      />
    </label>
  );
}

function TextArea({
  label,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </span>
      <textarea
        {...props}
        className={`min-h-[120px] w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${props.className ?? ""}`}
      />
    </label>
  );
}

function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
}) {
  const styles = {
    primary:
      "bg-blue-600 text-white hover:bg-blue-700 disabled:bg-blue-300",
    secondary:
      "bg-slate-100 text-slate-900 hover:bg-slate-200 disabled:bg-slate-50",
    danger: "bg-rose-600 text-white hover:bg-rose-700 disabled:bg-rose-300",
    ghost: "bg-transparent text-slate-700 hover:bg-slate-100 disabled:bg-slate-50",
  }[variant];

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [message, setMessage] = useState<string>("");
  const [error, setError] = useState<string>("");

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [pollStatus, setPollStatus] = useState<BatchStatus | null>(null);
  const [smtpConfigs, setSmtpConfigs] = useState<SmtpConfig[]>([]);
  const [activeConfig, setActiveConfig] = useState<SmtpConfig | null>(null);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [jobs, setJobs] = useState<ScheduledJob[]>([]);
  const [batchStatus, setBatchStatus] = useState<BatchStatus | null>(null);

  const [smtpForm, setSmtpForm] = useState(emptySmtpForm);
  const [editingConfigId, setEditingConfigId] = useState<string | null>(null);

  const [sendForm, setSendForm] = useState(emptySendForm);
  const [notificationForm, setNotificationForm] = useState(emptyNotificationForm);
  const [providerInfo, setProviderInfo] = useState<AnyRecord | null>(null);

  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [batchId, setBatchId] = useState("");

  const stats = useMemo(() => {
    const src = (dashboardData ?? {}) as AnyRecord;
    return [
      {
        label: "Total Sent",
        value: readNumber(src, ["sent", "sentCount", "totalSent", "emailsSent", "deliveryCount"]),
        hint: "Emails delivered across all campaigns",
      },
      {
        label: "Pending",
        value: readNumber(src, ["pending", "pendingCount", "queued", "queueCount"]),
        hint: "Waiting in the queue",
      },
      {
        label: "Failed",
        value: readNumber(src, ["failed", "failedCount", "errorCount"]),
        hint: "Messages that did not go through",
      },
      {
        label: "Active Jobs",
        value: readNumber(src, ["activeJobs", "jobsRunning", "runningJobs"]),
        hint: "Currently processing batches",
      },
    ];
  }, [dashboardData]);

  async function loadDashboard() {
    const [dashRes, pollRes, configRes, activeRes, reportRes, jobsRes, batchRes] =
      await Promise.allSettled([
        api.get("/dashboard/data"),
        api.get("/dashboard/poll-status"),
        api.get("/config/smtp"),
        api.get("/config/smtp/active"),
        api.get("/report"),
        api.get("/scheduled-jobs"),
        api.get("/batch-status"),
      ]);

    if (dashRes.status === "fulfilled") setDashboardData(dashRes.value.data);
    if (pollRes.status === "fulfilled") setPollStatus(pollRes.value.data);
    if (configRes.status === "fulfilled") setSmtpConfigs(safeArray<SmtpConfig>(configRes.value.data?.data ?? configRes.value.data));
    if (activeRes.status === "fulfilled") setActiveConfig(activeRes.value.data?.data ?? activeRes.value.data ?? null);
    if (reportRes.status === "fulfilled") setReports(safeArray<ReportItem>(reportRes.value.data?.data ?? reportRes.value.data));
    if (jobsRes.status === "fulfilled") setJobs(safeArray<ScheduledJob>(jobsRes.value.data?.data ?? jobsRes.value.data));
    if (batchRes.status === "fulfilled") setBatchStatus(batchRes.value.data);
  }

  async function refreshAll(showToast = true) {
    try {
      setRefreshing(true);
      setError("");
      await loadDashboard();
      if (showToast) setMessage("Dashboard refreshed successfully.");
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    refreshAll(false);
    const id = setInterval(() => {
      api.get("/dashboard/poll-status").then((res : { data: any }) => setPollStatus(res.data)).catch(() => {});
      api.get("/batch-status").then((res : { data: any }) => setBatchStatus(res.data)).catch(() => {});
      api.get("/scheduled-jobs").then((res : { data: any }) => setJobs(safeArray<ScheduledJob>(res.data?.data ?? res.data))).catch(() => {});
    }, 15000);

    return () => clearInterval(id);
  }, []);

  async function handleSmtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      setError("");
      setMessage("");

      const payload = {
        ...smtpForm,
        port: Number(smtpForm.port),
      };

      if (editingConfigId) {
        await api.put(`/config/smtp/${editingConfigId}`, payload);
        setMessage("SMTP config updated.");
      } else {
        await api.post("/config/smtp", payload);
        setMessage("SMTP config created.");
      }

      setSmtpForm(emptySmtpForm);
      setEditingConfigId(null);
      await refreshAll(false);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to save SMTP config.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteConfig(id: string) {
    if (!confirm("Delete this SMTP config?")) return;
    try {
      setSaving(true);
      setError("");
      await api.delete(`/config/smtp/${id}`);
      setMessage("SMTP config deleted.");
      await refreshAll(false);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to delete SMTP config.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefaultConfig(id: string) {
    try {
      setSaving(true);
      setError("");
      await api.post(`/config/smtp/${id}/default`);
      setMessage("Default SMTP config updated.");
      await refreshAll(false);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to set default SMTP config.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTestSmtp() {
    try {
      setSaving(true);
      setError("");
      setMessage("");
      const res = await api.post("/config/smtp/test", {
        ...smtpForm,
        port: Number(smtpForm.port),
      });
      setMessage(res.data?.message || "SMTP test sent successfully.");
    } catch (err: any) {
      setError(err?.response?.data?.message || "SMTP test failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      setError("");
      setMessage("");
      const res = await api.post("/send", sendForm);
      setMessage(res.data?.message || "Email sent successfully.");
      await refreshAll(false);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to send email.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTestNotification(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      setError("");
      setMessage("");
      const res = await api.post("/test-notification", notificationForm);
      setMessage(res.data?.message || "Notification sent.");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to send notification.");
    } finally {
      setSaving(false);
    }
  }

  async function handleProviderInfo() {
    try {
      setSaving(true);
      setError("");
      setMessage("");
      const res = await api.post("/provider-info", {
       configId: activeConfig?.id ?? activeConfig?.configId ?? (batchId || undefined),
      });
      setProviderInfo(res.data);
      setMessage("Provider information loaded.");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load provider info.");
    } finally {
      setSaving(false);
    }
  }

  async function handleParseExcel() {
    if (!excelFile) {
      setError("Please select an Excel file first.");
      return;
    }
    try {
      setSaving(true);
      setError("");
      setMessage("");
      const formData = new FormData();
      formData.append("file", excelFile);
      const res = await api.post("/parse-excel", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setMessage(res.data?.message || "Excel parsed successfully.");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to parse Excel file.");
    } finally {
      setSaving(false);
    }
  }

  async function handleJobDelete(id: string) {
    if (!confirm("Delete this scheduled job?")) return;
    try {
      setSaving(true);
      setError("");
      await api.delete(`/scheduled-jobs/${id}`);
      setMessage("Scheduled job deleted.");
      await refreshAll(false);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to delete job.");
    } finally {
      setSaving(false);
    }
  }

  async function handleBatchAction(
    action: "pause" | "resume" | "cancel"
  ) {
    try {
      setSaving(true);
      setError("");
      setMessage("");
      const targetBatch = batchId || readString(batchStatus, ["batchId", "id"], "");
      if (!targetBatch) {
        setError("Batch ID is required.");
        return;
      }

      if (action === "pause") {
        await api.post("/batch-pause", { batchId: targetBatch });
        setMessage("Batch paused.");
      }

      if (action === "resume") {
        await api.post("/batch-resume", { batchId: targetBatch });
        setMessage("Batch resumed.");
      }

      if (action === "cancel") {
        await api.delete("/batch-cancel", { data: { batchId: targetBatch } });
        setMessage("Batch cancelled.");
      }

      await refreshAll(false);
    } catch (err: any) {
      setError(err?.response?.data?.message || `Failed to ${action} batch.`);
    } finally {
      setSaving(false);
    }
  }

  async function exportCsv() {
    try {
      setSaving(true);
      setError("");
      await downloadFile("/report/export/csv", "report.csv");
      setMessage("CSV exported.");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to export CSV.");
    } finally {
      setSaving(false);
    }
  }

  async function exportJson() {
    try {
      setSaving(true);
      setError("");
      await downloadFile("/report/export/json", "report.json");
      setMessage("JSON exported.");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to export JSON.");
    } finally {
      setSaving(false);
    }
  }

  async function clearReports() {
    if (!confirm("Clear all report data?")) return;
    try {
      setSaving(true);
      setError("");
      await api.delete("/report/clear");
      setMessage("Reports cleared.");
      await refreshAll(false);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to clear reports.");
    } finally {
      setSaving(false);
    }
  }

  const currentSmtpRows = smtpConfigs.length > 0 ? smtpConfigs : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-wider text-blue-600">
              Bulk Email Sender
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage SMTP configs, send emails, monitor jobs, and export reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => refreshAll()}>
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setActiveTab("smtp")}
            >
              Add SMTP
            </Button>
            <Button
              variant="primary"
              onClick={() => setActiveTab("send")}
            >
              Send Email
            </Button>
          </div>
        </div>

        {(message || error) && (
          <div className="mb-6 space-y-2">
            {message ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {message}
              </div>
            ) : null}
            {error ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            ) : null}
          </div>
        )}

        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {stats.map((item) => (
            <StatCard
              key={item.label}
              label={item.label}
              value={item.value}
              hint={item.hint}
            />
          ))}
        </div>

        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          <div className="flex flex-wrap gap-2">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                  activeTab === tab.key
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
            Loading dashboard...
          </div>
        ) : null}

        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <SectionCard
                title="Live Poll Status"
                description="Backend polling status and delivery health."
              >
                <div className="space-y-3 text-sm">
                  <Row label="Status" value={readString(pollStatus, ["status", "state"])} />
                  <Row label="Last Update" value={readString(pollStatus, ["updatedAt", "lastUpdatedAt", "timestamp"])} />
                  <Row label="Pending Jobs" value={readNumber(pollStatus, ["pendingJobs", "queuedJobs", "queue"], 0)} />
                  <Row label="Failed Jobs" value={readNumber(pollStatus, ["failedJobs", "failures"], 0)} />
                </div>
              </SectionCard>

              <SectionCard
                title="Active SMTP"
                description="The SMTP config currently in use."
                action={
                  <Button
                    variant="secondary"
                    onClick={() => setActiveTab("smtp")}
                  >
                    Manage
                  </Button>
                }
              >
                <div className="space-y-3 text-sm">
                  <Row label="Name" value={readString(activeConfig, ["name"])} />
                  <Row label="Host" value={readString(activeConfig, ["host"])} />
                  <Row label="Port" value={readString(activeConfig, ["port"])} />
                  <Row label="From Email" value={readString(activeConfig, ["fromEmail", "from"])} />
                  <Row label="Default" value={readString(activeConfig, ["isDefault"] as any)} />
                </div>
              </SectionCard>

              <SectionCard
                title="Reports"
                description="Quick export and cleanup actions."
              >
                <div className="flex flex-wrap gap-2">
                  <Button onClick={exportCsv} disabled={saving}>Export CSV</Button>
                  <Button variant="secondary" onClick={exportJson} disabled={saving}>Export JSON</Button>
                  <Button variant="danger" onClick={clearReports} disabled={saving}>Clear</Button>
                </div>
              </SectionCard>
            </div>

            <SectionCard
              title="Recent Reports"
              description="Latest report entries returned by /report."
            >
              <div className="overflow-x-auto">
                <table className="min-w-full border-separate border-spacing-0">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                      <th className="border-b border-slate-200 px-3 py-3">ID</th>
                      <th className="border-b border-slate-200 px-3 py-3">Subject</th>
                      <th className="border-b border-slate-200 px-3 py-3">Status</th>
                      <th className="border-b border-slate-200 px-3 py-3">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.length > 0 ? (
                      reports.slice(0, 6).map((item, idx) => (
                        <tr key={getId(item) || idx} className="text-sm">
                          <td className="border-b border-slate-100 px-3 py-3 text-slate-700">
                            {getId(item) || "-"}
                          </td>
                          <td className="border-b border-slate-100 px-3 py-3 text-slate-700">
                            {readString(item, ["subject", "title", "name"])}
                          </td>
                          <td className="border-b border-slate-100 px-3 py-3">
                            <Badge value={readString(item, ["status"])} />
                          </td>
                          <td className="border-b border-slate-100 px-3 py-3 text-slate-600">
                            {readString(item, ["createdAt", "created_at", "timestamp"])}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="px-3 py-4 text-sm text-slate-500" colSpan={4}>
                          No report entries found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        )}

        {activeTab === "smtp" && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SectionCard
              title={editingConfigId ? "Edit SMTP Config" : "Create SMTP Config"}
              description="Add or update SMTP settings."
              action={
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={handleTestSmtp} disabled={saving}>
                    Test
                  </Button>
                  <Button variant="ghost" onClick={() => {
                    setEditingConfigId(null);
                    setSmtpForm(emptySmtpForm);
                  }}>
                    Reset
                  </Button>
                </div>
              }
            >
              <form onSubmit={handleSmtpSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Input
                  label="Name"
                  value={smtpForm.name}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Primary SMTP"
                />
                <Input
                  label="Host"
                  value={smtpForm.host}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, host: e.target.value }))}
                  placeholder="smtp.gmail.com"
                />
                <Input
                  label="Port"
                  type="number"
                  value={smtpForm.port}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, port: Number(e.target.value) }))}
                  placeholder="587"
                />
                <label className="flex items-center gap-3 rounded-xl border border-slate-300 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={smtpForm.secure}
                    onChange={(e) => setSmtpForm((p) => ({ ...p, secure: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium text-slate-700">Secure TLS</span>
                </label>
                <Input
                  label="Username"
                  value={smtpForm.username}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, username: e.target.value }))}
                  placeholder="username@example.com"
                />
                <Input
                  label="Password"
                  type="password"
                  value={smtpForm.password}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="••••••••"
                />
                <Input
                  label="From Email"
                  value={smtpForm.fromEmail}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, fromEmail: e.target.value }))}
                  placeholder="noreply@example.com"
                  className="md:col-span-2"
                />

                <div className="md:col-span-2 flex flex-wrap gap-2 pt-2">
                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving..." : editingConfigId ? "Update Config" : "Create Config"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleTestSmtp}
                    disabled={saving}
                  >
                    Run SMTP Test
                  </Button>
                </div>
              </form>
            </SectionCard>

            <SectionCard
              title="SMTP Configurations"
              description="All saved SMTP profiles."
            >
              <div className="space-y-3">
                {currentSmtpRows.length > 0 ? (
                  currentSmtpRows.map((cfg) => {
                    const id = getId(cfg);
                    return (
                      <div
                        key={id}
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-semibold text-slate-900">
                                {readString(cfg, ["name"])}
                              </h3>
                              {cfg.isDefault ? (
                                <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700">
                                  Default
                                </span>
                              ) : null}
                              {cfg.isActive ? (
                                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700">
                                  Active
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1 text-sm text-slate-600">
                              {readString(cfg, ["host"])}:{readString(cfg, ["port"])} · {readString(cfg, ["fromEmail"])}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="secondary"
                              onClick={() => {
                                setEditingConfigId(id);
                                setSmtpForm({
                                  name: readString(cfg, ["name"], ""),
                                  host: readString(cfg, ["host"], ""),
                                  port: Number(cfg.port ?? 587),
                                  secure: Boolean(cfg.secure),
                                  username: readString(cfg, ["username"], ""),
                                  password: "",
                                  fromEmail: readString(cfg, ["fromEmail"], ""),
                                });
                                setActiveTab("smtp");
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="secondary"
                              onClick={() => handleSetDefaultConfig(id)}
                              disabled={saving}
                            >
                              Make Default
                            </Button>
                            <Button
                              variant="danger"
                              onClick={() => handleDeleteConfig(id)}
                              disabled={saving}
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">
                    No SMTP configs found.
                  </div>
                )}
              </div>
            </SectionCard>

            <SectionCard
              title="Active Config JSON"
              description="Useful for debugging or checking raw backend response."
              action={
                <Button
                  variant="secondary"
                  onClick={() => handleProviderInfo()}
                  disabled={saving}
                >
                  Load Provider Info
                </Button>
              }
            >
              <pre className="max-h-[320px] overflow-auto rounded-2xl bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                {JSON.stringify(activeConfig ?? {}, null, 2)}
              </pre>
            </SectionCard>

            <SectionCard
              title="Provider Info"
              description="Loaded from /provider-info."
            >
              <pre className="max-h-[320px] overflow-auto rounded-2xl bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                {JSON.stringify(providerInfo ?? {}, null, 2)}
              </pre>
            </SectionCard>
          </div>
        )}

        {activeTab === "send" && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SectionCard
              title="Send Email"
              description="Use /send to dispatch a bulk or single email."
            >
              <form onSubmit={handleSend} className="space-y-4">
                <Input
                  label="To"
                  value={sendForm.to}
                  onChange={(e) => setSendForm((p) => ({ ...p, to: e.target.value }))}
                  placeholder="recipient@example.com"
                />
                <Input
                  label="Subject"
                  value={sendForm.subject}
                  onChange={(e) => setSendForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder="Monthly update"
                />
                <TextArea
                  label="Message"
                  value={sendForm.message}
                  onChange={(e) => setSendForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Write your email content here..."
                />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={saving}>
                    {saving ? "Sending..." : "Send Email"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setSendForm(emptySendForm)}
                  >
                    Clear
                  </Button>
                </div>
              </form>
            </SectionCard>

            <SectionCard
              title="Test Notification"
              description="Send a quick notification for smoke testing."
            >
              <form onSubmit={handleTestNotification} className="space-y-4">
                <Input
                  label="Email"
                  value={notificationForm.email}
                  onChange={(e) =>
                    setNotificationForm((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="you@example.com"
                />
                <TextArea
                  label="Message"
                  value={notificationForm.message}
                  onChange={(e) =>
                    setNotificationForm((p) => ({ ...p, message: e.target.value }))
                  }
                  placeholder="Test notification message"
                />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={saving}>
                    Send Test Notification
                  </Button>
                </div>
              </form>
            </SectionCard>

            <SectionCard
              title="Excel Parser"
              description="Upload a sheet and parse recipient data."
            >
              <div className="space-y-4">
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => setExcelFile(e.target.files?.[0] ?? null)}
                  className="block w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-blue-700 hover:file:bg-blue-100"
                />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={handleParseExcel} disabled={saving}>
                    Parse Excel
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => setExcelFile(null)}
                  >
                    Remove File
                  </Button>
                </div>
                {excelFile ? (
                  <p className="text-sm text-slate-500">
                    Selected: {excelFile.name}
                  </p>
                ) : null}
              </div>
            </SectionCard>

            <SectionCard
              title="Batch Controls"
              description="Pause, resume, or cancel a batch."
            >
              <div className="space-y-4">
                <Input
                  label="Batch ID"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  placeholder={readString(batchStatus, ["batchId", "id"], "Enter batch id")}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => handleBatchAction("pause")}
                    disabled={saving}
                  >
                    Pause
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleBatchAction("resume")}
                    disabled={saving}
                  >
                    Resume
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => handleBatchAction("cancel")}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                </div>
                <pre className="max-h-[220px] overflow-auto rounded-2xl bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                  {JSON.stringify(batchStatus ?? {}, null, 2)}
                </pre>
              </div>
            </SectionCard>
          </div>
        )}

        {activeTab === "reports" && (
          <div className="space-y-6">
            <SectionCard
              title="Reports Actions"
              description="Export or clear reports from the backend."
              action={
                <div className="flex flex-wrap gap-2">
                  <Button onClick={exportCsv} disabled={saving}>
                    Export CSV
                  </Button>
                  <Button variant="secondary" onClick={exportJson} disabled={saving}>
                    Export JSON
                  </Button>
                  <Button variant="danger" onClick={clearReports} disabled={saving}>
                    Clear Reports
                  </Button>
                </div>
              }
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <StatCard
                  label="Report Count"
                  value={reports.length}
                  hint="Items returned by /report"
                />
                <StatCard
                  label="Active Config"
                  value={activeConfig ? "Yes" : "No"}
                  hint="Whether an SMTP config is active"
                />
                <StatCard
                  label="Polling"
                  value={readString(pollStatus, ["status", "state"])}
                  hint="Current background status"
                />
              </div>
            </SectionCard>

            <SectionCard
              title="Raw Report Data"
              description="Useful for debugging frontend integration."
            >
              <div className="overflow-auto rounded-2xl border border-slate-200">
                <table className="min-w-full border-separate border-spacing-0">
                  <thead className="bg-slate-50">
                    <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                      <th className="border-b border-slate-200 px-3 py-3">ID</th>
                      <th className="border-b border-slate-200 px-3 py-3">Type</th>
                      <th className="border-b border-slate-200 px-3 py-3">Status</th>
                      <th className="border-b border-slate-200 px-3 py-3">Meta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.length > 0 ? (
                      reports.map((item, idx) => (
                        <tr key={getId(item) || idx} className="text-sm">
                          <td className="border-b border-slate-100 px-3 py-3 text-slate-700">
                            {getId(item) || "-"}
                          </td>
                          <td className="border-b border-slate-100 px-3 py-3 text-slate-700">
                            {readString(item, ["type", "category", "subject", "name"])}
                          </td>
                          <td className="border-b border-slate-100 px-3 py-3">
                            <Badge value={readString(item, ["status"])} />
                          </td>
                          <td className="border-b border-slate-100 px-3 py-3 text-slate-600">
                            {formatValue(item.meta ?? item.details ?? item.data)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="px-3 py-4 text-sm text-slate-500" colSpan={4}>
                          No reports found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        )}

        {activeTab === "jobs" && (
          <div className="space-y-6">
            <SectionCard
              title="Scheduled Jobs"
              description="All jobs returned by /scheduled-jobs."
              action={
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => refreshAll()} disabled={saving}>
                    Reload
                  </Button>
                </div>
              }
            >
              <div className="space-y-3">
                {jobs.length > 0 ? (
                  jobs.map((job, idx) => {
                    const id = getId(job) || String(idx);
                    return (
                      <div
                        key={id}
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                          <div className="space-y-1">
                            <h3 className="text-base font-semibold text-slate-900">
                              {readString(job, ["name", "title", "jobName"])}
                            </h3>
                            <p className="text-sm text-slate-600">
                              ID: {id}
                            </p>
                            <p className="text-sm text-slate-600">
                              Status: {readString(job, ["status"])}
                            </p>
                            <p className="text-sm text-slate-600">
                              Next run: {readString(job, ["nextRun", "nextRunAt"])}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="danger"
                              onClick={() => handleJobDelete(id)}
                              disabled={saving}
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">
                    No scheduled jobs found.
                  </div>
                )}
              </div>
            </SectionCard>

            <SectionCard
              title="Batch Status"
              description="Live response from /batch-status."
            >
              <pre className="max-h-[320px] overflow-auto rounded-2xl bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                {JSON.stringify(batchStatus ?? {}, null, 2)}
              </pre>
            </SectionCard>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-2 last:border-b-0">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-900">{value}</span>
    </div>
  );
}

function Badge({ value }: { value: string }) {
  const v = value?.toLowerCase?.() ?? "";
  const tone =
    v.includes("success") || v.includes("sent") || v.includes("active")
      ? "bg-emerald-100 text-emerald-700"
      : v.includes("fail") || v.includes("error")
      ? "bg-rose-100 text-rose-700"
      : v.includes("pending") || v.includes("queue")
      ? "bg-amber-100 text-amber-700"
      : "bg-slate-100 text-slate-700";

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>
      {value || "-"}
    </span>
  );
}