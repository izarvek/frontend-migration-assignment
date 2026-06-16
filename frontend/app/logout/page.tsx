"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";

const api = axios.create({
  baseURL: "http://localhost:5000",
  withCredentials: true,
});

export default function Logout() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("Logging out...");

  useEffect(() => {
    const logout = async () => {
      try {
        await api.post("/auth/logout");

        setMessage("Logged out successfully");

        setTimeout(() => {
          router.replace("/login");
        }, 1000);
      } catch (error) {
        setMessage("Failed to logout");

        setTimeout(() => {
          router.replace("/login");
        }, 1500);
      } finally {
        setLoading(false);
      }
    };

    logout();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md text-center">
        <h1 className="text-2xl font-bold text-slate-900 mb-4">
          Logout
        </h1>

        <p className="text-slate-600">
          {loading ? "Please wait..." : message}
        </p>
      </div>
    </div>
  );
}