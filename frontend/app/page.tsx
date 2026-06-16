import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col items-center justify-center px-6">
        <div className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
          <div className="text-center">
            <h1 className="text-5xl font-bold text-slate-900">
              Bulk Email Sender
            </h1>

            <p className="mt-4 text-lg text-slate-600">
              Modern email campaign management platform built with
              Next.js and Hono.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            <Link
              href="/dashboard"
              className="rounded-xl bg-blue-600 px-6 py-3 text-center font-medium text-white transition hover:bg-blue-700"
            >
              Dashboard
            </Link>

            <Link
              href="/login"
              className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-center font-medium text-slate-900 transition hover:bg-slate-100"
            >
              Login
            </Link>

            <Link
              href="/register"
              className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-center font-medium text-slate-900 transition hover:bg-slate-100"
            >
              Register
            </Link>
          </div>

          <div className="mt-10 rounded-2xl bg-slate-100 p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              Features
            </h2>

            <ul className="mt-4 space-y-2 text-slate-600">
              <li>• Bulk Email Campaign Management</li>
              <li>• SMTP Configuration Management</li>
              <li>• Delivery Reports & Analytics</li>
              <li>• Batch Processing & Scheduling</li>
              <li>• Excel Recipient Import</li>
            </ul>
          </div>
        </div>
      </div>
    </main>
  );
}