"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { handleSessionExpiry } from "@/utils/handleSessionExpiry";
import {
  getEmailTemplateAdmin,
  upsertEmailTemplateAdmin,
} from "@/api/emailTemplateApis";
import { normalizeInvitationHtml } from "@/utils/invitationHtml";

const ReactQuill = dynamic(() => import("react-quill-new"), {
  ssr: false,
  loading: () => <p style={{ padding: "20px" }}>Loading editor...</p>,
});

import "react-quill-new/dist/quill.snow.css";

const LMS_KEYS = {
  DIY: "lms-access-diy",
  DWY: "lms-access-dwy",
} as const;

type LmsTab = keyof typeof LMS_KEYS;

const modules = {
  toolbar: [
    [{ header: [1, 2, 3, 4, 5, 6, false] }],
    ["bold", "italic", "underline", "strike"],
    [{ color: [] }, { background: [] }],
    [{ list: "ordered" }, { list: "bullet" }],
    ["link"],
    ["clean"],
  ],
};

const formats = [
  "header",
  "bold",
  "italic",
  "underline",
  "strike",
  "color",
  "background",
  "list",
  "bullet",
  "link",
];

type EditorState = {
  subject: string;
  html: string;
};

const emptyState = (): EditorState => ({ subject: "", html: "" });

export default function LmsAccessPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<LmsTab>("DWY");
  const [drafts, setDrafts] = useState<Record<LmsTab, EditorState>>({
    DIY: emptyState(),
    DWY: emptyState(),
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Missing admin token");
        return;
      }

      const [diy, dwy] = await Promise.all([
        getEmailTemplateAdmin(token, LMS_KEYS.DIY),
        getEmailTemplateAdmin(token, LMS_KEYS.DWY),
      ]);

      setDrafts({
        DIY: {
          subject: diy.subject || "",
          html: normalizeInvitationHtml(diy.html || ""),
        },
        DWY: {
          subject: dwy.subject || "",
          html: normalizeInvitationHtml(dwy.html || ""),
        },
      });
    } catch (err: any) {
      const message = err?.message || "Failed to load LMS access templates";
      if (handleSessionExpiry(message, router, true)) return;
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const saveActiveTemplate = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Missing admin token");
        return;
      }

      const draft = drafts[activeTab];
      await upsertEmailTemplateAdmin(token, {
        key: LMS_KEYS[activeTab],
        subject: draft.subject,
        html: draft.html,
      });
      toast.success(`${activeTab} LMS Access message saved`);
    } catch (err: any) {
      const message = err?.message || "Failed to save LMS access template";
      if (handleSessionExpiry(message, router, true)) return;
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    loadTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = drafts[activeTab];

  return (
    <main className="w-full p-6 sm:p-10">
      <div className="w-full bg-white rounded-xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)] mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1e293b]">LMS Access</h1>
          <p className="text-sm text-gray-500 mt-1">
            Edit the emails sent automatically after a user purchases DIY or DWY
            support.
          </p>
        </div>

        <button
          type="button"
          onClick={saveActiveTemplate}
          disabled={saving || loading}
          className="inline-flex items-center gap-2 bg-gradient-to-r from-[#2b4e7e] to-[#1D3557] hover:from-[#1D3557] hover:to-[#192e4b] text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition-colors shadow-sm disabled:opacity-60"
        >
          Save {activeTab} Message
        </button>
      </div>

      <div className="flex gap-2 mb-4">
        {(["DWY", "DIY"] as LmsTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === tab
                ? "bg-[#1D3557] text-white"
                : "bg-white text-[#1D3557] border border-gray-200 hover:bg-gray-50"
            }`}
          >
            {tab} Message
          </button>
        ))}
      </div>

      <div className="w-full bg-white rounded-xl shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-gray-100 overflow-hidden">
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label
              htmlFor="lmsSubject"
              className="text-sm font-semibold text-gray-600 shrink-0"
            >
              Subject:
            </label>
            <input
              id="lmsSubject"
              type="text"
              value={current.subject}
              onChange={(e) =>
                setDrafts((prev) => ({
                  ...prev,
                  [activeTab]: { ...prev[activeTab], subject: e.target.value },
                }))
              }
              placeholder={`${activeTab} LMS Access email subject`}
              disabled={loading}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 hover:border-gray-300 transition-all duration-200 disabled:bg-gray-50"
            />
          </div>

          <div className="custom-quill-container invitation-quill-view rounded-xl border border-gray-200 overflow-hidden">
            <ReactQuill
              theme="snow"
              value={current.html}
              onChange={(html) =>
                setDrafts((prev) => ({
                  ...prev,
                  [activeTab]: { ...prev[activeTab], html },
                }))
              }
              modules={modules}
              formats={formats}
              readOnly={loading}
            />
          </div>

          <p className="text-xs text-gray-500">
            Placeholders:{" "}
            <span className="font-mono">{`{{firstName}}`}</span>,{" "}
            <span className="font-mono">{`{{email}}`}</span>,{" "}
            <span className="font-mono">{`{{planName}}`}</span>,{" "}
            <span className="font-mono">{`{{planType}}`}</span>
          </p>
        </div>
      </div>
    </main>
  );
}
