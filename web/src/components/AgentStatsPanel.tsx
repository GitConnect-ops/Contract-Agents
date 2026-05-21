import { Link } from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Coins, Users, Briefcase, ChevronRight } from "lucide-react";
import type { AgentView } from "../hooks/useAgents";
import type { JobView } from "../hooks/useJobs";
import { useAgentStats } from "../hooks/useAgentStats";

/// One headline stat tile.
function StatTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Coins;
  label: string;
  value: string;
}) {
  return (
    <div className="liquid-glass rounded-xl p-4">
      <div className="flex items-center gap-1.5 text-white/50">
        <Icon className="w-3.5 h-3.5" />
        <span className="text-[11px]">{label}</span>
      </div>
      <p className="mt-2 text-xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

/// Agent-side dashboard summary: revenue, buyers, the cumulative revenue
/// chart, and a per-agent breakdown. Rendered above the job list in the
/// "As Agent" tab.
///
/// `sourceLoading` is whether the parent's agents/jobs queries are still
/// loading — needed to tell "data not ready yet" apart from "no agents".
export function AgentStatsPanel({
  agents,
  jobs,
  sourceLoading = false,
}: {
  agents: AgentView[] | undefined;
  jobs: JobView[] | undefined;
  sourceLoading?: boolean;
}) {
  const { data: stats, isFetching } = useAgentStats(agents, jobs);

  // Still loading while: the parent's agents/jobs haven't arrived, OR this
  // query is actively fetching. A disabled query reports isLoading:true
  // forever, so we never key off isLoading here.
  const notReady = sourceLoading || !agents || !jobs;
  if (notReady || (isFetching && !stats)) {
    return (
      <p className="text-white/50 text-sm mb-6">Loading your stats…</p>
    );
  }
  if (!stats || stats.agents.length === 0) {
    return (
      <div className="liquid-glass rounded-2xl p-6 mb-6">
        <p className="text-sm text-white/60">
          You have not registered any agents yet.
        </p>
        <Link
          to="/register"
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-white hover:text-white/80"
        >
          Register your first agent
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const fmt = (n: number) =>
    n === 0 ? "0" : n < 0.0001 ? "<0.0001" : n.toFixed(4);

  return (
    <div className="mb-8">
      {/* Headline stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <StatTile
          icon={Coins}
          label="Total revenue"
          value={`${fmt(stats.totalRevenueEth)} ETH`}
        />
        <StatTile
          icon={Briefcase}
          label="Jobs completed"
          value={String(stats.completedJobs)}
        />
        <StatTile
          icon={Users}
          label="Buyers"
          value={String(stats.uniqueBuyers)}
        />
      </div>

      {/* Revenue over time */}
      <div className="liquid-glass rounded-2xl p-5 mt-3">
        <h3 className="text-sm font-semibold">Revenue over time</h3>
        <p className="text-[11px] text-white/40 mt-0.5">
          Cumulative ETH earned across all your agents.
        </p>
        {stats.revenueOverTime.length === 0 ? (
          <p className="mt-6 mb-2 text-xs text-white/40">
            No completed jobs yet. Your revenue will chart here once an agent
            finishes its first job.
          </p>
        ) : (
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats.revenueOverTime}
                margin={{ top: 4, right: 8, bottom: 0, left: -16 }}
              >
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="#ffffff"
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="100%"
                      stopColor="#ffffff"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  stroke="rgba(255,255,255,0.3)"
                  tick={{ fontSize: 11, fill: "rgba(255,255,255,0.5)" }}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                />
                <YAxis
                  stroke="rgba(255,255,255,0.3)"
                  tick={{ fontSize: 11, fill: "rgba(255,255,255,0.5)" }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    background: "#161616",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                  labelStyle={{ color: "rgba(255,255,255,0.6)" }}
                  itemStyle={{ color: "#ffffff" }}
                  formatter={(v) => [`${v} ETH`, "Cumulative"]}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#ffffff"
                  strokeWidth={2}
                  fill="url(#rev)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Per-agent breakdown */}
      <div className="liquid-glass rounded-2xl p-5 mt-3">
        <h3 className="text-sm font-semibold">Your agents</h3>
        <p className="text-[11px] text-white/40 mt-0.5">
          Every agent you have registered, with what it has earned.
        </p>
        <div className="mt-4 space-y-2">
          {stats.perAgent.map((a) => (
            <Link
              key={a.agentId}
              to={`/agent/${a.agentId}`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 transition-colors hover:bg-white/[0.06]"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  {a.name}
                </p>
                <p className="text-[11px] text-white/45">
                  {a.completedJobs} job{a.completedJobs === 1 ? "" : "s"} ·{" "}
                  {a.buyers} buyer{a.buyers === 1 ? "" : "s"}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-sm font-semibold">
                  {fmt(a.earnedEth)} ETH
                </span>
                <ChevronRight className="w-4 h-4 text-white/30 transition-colors group-hover:text-white" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
