import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";

const API_BASE = (import.meta.env["VITE_API_BASE_URL"] || "").replace(/\/$/, "");

type Z3VerdictItem = {
  cwe: string;
  z3_verdict: string;
  smt_verified: boolean;
};

type AgentAuditEntry = {
  cwe: string;
  proposal_id: string;
  votes: Record<string, string>;
  quorum_decision: string;
  timestamp: number;
};

type AuditLogRecord = {
  audit_id: string;
  timestamp: number;
  scan_mode: string;
  target_domain: string;
  status: string;
  findings_count: number;
  z3_verdicts: Z3VerdictItem[];
  agent_audit_log: AgentAuditEntry[];
  human_approval_gate: {
    status: string;
    reviewer?: string;
    requires_human_approval?: boolean;
    direct_merge_to_main_blocked?: boolean;
  };
};

export const Route = createFileRoute("/audit-console")({
  head: () => ({
    meta: [
      { title: "GrayStrike — Authorized Agent Audit & Proof Console" },
      {
        name: "description",
        content:
          "Inspect evidence-based deterministic quorum votes, Z3 subset verification verdicts, and human approval gates.",
      },
    ],
  }),
  component: AuditConsolePage,
});

function AuditConsolePage() {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [reviewerName, setReviewerName] = useState("anas.raja");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${API_BASE}/api/v1/audit/logs?limit=20`);
      if (!res.ok) {
        throw new Error(`Audit log endpoint returned status ${res.status}`);
      }
      const data = await res.json();
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch {
      setErrorMsg("Unable to fetch audit logs. Ensure the GrayStrike backend API is running.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  async function submitDecision(auditId: string, decision: "approve" | "rollback") {
    const cleanReviewer = reviewerName.trim() || "security.lead";
    setUpdatingId(auditId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/audit/${auditId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reviewer: cleanReviewer }),
      });
      if (res.ok) {
        const updated = await res.json();
        setLogs((prev) => prev.map((item) => (item.audit_id === auditId ? updated : item)));
      }
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <main id="audit-console-root" className="audit-console-page">
      <header className="site-header">
        <div className="site-header-inner">
          <Link className="brand" to="/" aria-label="GrayStrike home">
            <span className="brand-mark"><Shield aria-hidden="true" /></span>
            <span>Gray<span className="brand-name-accent">Strike</span></span>
          </Link>

          <nav className="desktop-nav" aria-label="Console navigation">
            <Link to="/">Executive Overview</Link>
            <a href="#audit-records">Audit Telemetry</a>
          </nav>

          <div className="header-cta">
            <Button asChild variant="outline" size="sm" className="header-start">
              <Link to="/">
                <ArrowLeft aria-hidden="true" /> Back to home
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="section-pad console-section" id="audit-records">
        <div className="page-width">
          <div className="console-header">
            <div>
              <span className="section-kicker"><span /> AUTHORIZED TECHNICAL CONSOLE</span>
              <h1>Agent Audit Logs &amp; Verification Evidence</h1>
              <p className="console-subtitle">
                Inspect scan modes, Z3 subset verification verdicts, evidence-based evaluator quorum votes, and human approval gates.
              </p>
            </div>
            <div className="console-controls">
              <label className="reviewer-field">
                <span>Reviewer ID</span>
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="engineer.name"
                />
              </label>
              <Button type="button" onClick={fetchLogs} className="button-blue" disabled={loading}>
                <RefreshCw className={loading ? "animate-spin" : ""} aria-hidden="true" />
                Refresh Logs
              </Button>
            </div>
          </div>

          {errorMsg && <p className="scan-feedback">{errorMsg}</p>}

          {!loading && logs.length === 0 && !errorMsg && (
            <div className="console-empty-card">
              <ShieldCheck aria-hidden="true" />
              <h2>No audit telemetry recorded yet</h2>
              <p>
                Run a URL scan from the <Link to="/">landing page</Link> to inspect live Z3 verdicts,
                multi-agent voting consensus, and human-approval gates here.
              </p>
            </div>
          )}

          <div className="console-records-list">
            {logs.map((record) => {
              const gateStatus = record.human_approval_gate?.status || "AWAITING_HUMAN_APPROVAL";
              return (
                <article className="console-record-card" key={record.audit_id}>
                  <div className="console-record-top">
                    <div>
                      <div className="console-badges">
                        <span className="finding-cwe">{record.audit_id}</span>
                        <span className="severity-pill severity-low">{record.scan_mode}</span>
                        <span
                          className={`severity-pill ${
                            gateStatus === "APPROVED_BY_HUMAN"
                              ? "severity-low"
                              : gateStatus === "ROLLED_BACK_BY_HUMAN"
                                ? "severity-critical"
                                : "severity-medium"
                          }`}
                        >
                          {gateStatus}
                        </span>
                      </div>
                      <h2>{record.target_domain || "Unknown Target"}</h2>
                      <p className="finding-location">
                        {new Date(record.timestamp * 1000).toLocaleString()} · {record.findings_count} findings · Status:{" "}
                        {record.status}
                      </p>
                    </div>

                    <div className="console-decision-actions">
                      <Button
                        type="button"
                        size="sm"
                        className="button-blue"
                        disabled={updatingId === record.audit_id}
                        onClick={() => submitDecision(record.audit_id, "approve")}
                      >
                        <CheckCircle2 aria-hidden="true" /> Approve Fix
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={updatingId === record.audit_id}
                        onClick={() => submitDecision(record.audit_id, "rollback")}
                      >
                        <RotateCcw aria-hidden="true" /> Rollback
                      </Button>
                    </div>
                  </div>

                  <div className="console-panels-grid">
                    <div className="console-subpanel">
                      <h3>
                        <ShieldAlert aria-hidden="true" /> Z3 Subset Verification Verdicts
                      </h3>
                      {record.z3_verdicts.length === 0 ? (
                        <p className="finding-location">No findings evaluated.</p>
                      ) : (
                        <ul className="console-list">
                          {record.z3_verdicts.map((zv, idx) => (
                            <li key={`${zv.cwe}-${idx}`}>
                              <span className="finding-cwe">{zv.cwe}</span>
                              <span className={zv.smt_verified ? "finding-verified" : "finding-cwe"}>
                                {zv.z3_verdict}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="console-subpanel">
                      <h3>
                        <Users aria-hidden="true" /> Deterministic Evaluator Quorum Votes
                      </h3>
                      {record.agent_audit_log.length === 0 ? (
                        <p className="finding-location">No agent deliberation entries.</p>
                      ) : (
                        <ul className="console-list">
                          {record.agent_audit_log.map((entry, idx) => (
                            <li key={`${entry.proposal_id}-${idx}`}>
                              <div>
                                <strong>{entry.cwe}</strong> · {entry.quorum_decision}
                                <div className="finding-location">
                                  {Object.entries(entry.votes)
                                    .map(([agent, vote]) => `${agent}: ${vote}`)
                                    .join(" | ")}
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
