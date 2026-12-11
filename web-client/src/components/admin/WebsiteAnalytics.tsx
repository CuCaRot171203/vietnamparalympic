"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Drawer,
  Modal,
  Pagination,
  Skeleton,
  Tabs,
  Tooltip,
} from "antd";
import dayjs from "dayjs";
import {
  Activity,
  CalendarDays,
  Clock3,
  Download,
  Eye,
  Globe2,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings2,
  Trash2,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  DEFAULT_WEBSITE_ANALYTICS,
  ANALYTICS_PERIOD_START,
  ANALYTICS_PERIOD_END,
  ANALYTICS_PERIOD_DAYS,
  getWebsiteAnalyticsBreakdowns,
  summarizeWebsiteAnalytics,
  websiteAnalyticsSchema,
  type AnalyticsDay,
  type WebsiteAnalytics as AnalyticsData,
  type WebsiteAnalyticsRecord,
} from "@vietnam-parasports/shared";
import { apiClient } from "@/lib/api-client";
import styles from "./website-analytics.module.css";

const endpoint = "/statistics/website-analytics-demo";
const colors = ["var(--admin-accent)", "#729784", "#b99858", "#8c82aa"];
const sourceLabels = {
  organic: ["Tìm kiếm tự nhiên", "Organic search"],
  direct: ["Truy cập trực tiếp", "Direct"],
  social: ["Mạng xã hội", "Social"],
  referral: ["Website giới thiệu", "Referral"],
};
const deviceLabels = {
  mobile: ["Điện thoại", "Mobile"],
  desktop: ["Máy tính", "Desktop"],
  tablet: ["Máy tính bảng", "Tablet"],
};
const pageLabels = {
  "club-profiles": ["Hồ sơ câu lạc bộ", "Club profiles"],
  home: ["Trang chủ", "Homepage"],
  clubs: ["Danh sách CLB", "Club directory"],
  sports: ["Bộ môn thể thao", "Sports"],
  news: ["Tin tức", "News"],
  about: ["Giới thiệu", "About us"],
};
const copyData = (data: AnalyticsData) => structuredClone(data);
const dateLabel = (date: string) => date.split("-").reverse().join("/");
const tooltipStyle = {
  background: "var(--admin-raised)",
  color: "var(--admin-ink)",
  border: "1px solid var(--admin-line)",
  borderRadius: 10,
  fontSize: 12,
};
const axis = { fontSize: 11, fill: "var(--admin-muted)" };

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.card}>
      <h3>{title}</h3>
      <p className={styles.caption}>{subtitle}</p>
      <div className={styles.chart}>{children}</div>
    </section>
  );
}

function Distribution({
  title,
  entries,
  unit,
  total,
  format,
}: {
  title: string;
  entries: { name: string; value: number }[];
  unit: string;
  total: number;
  format: (value: number) => string;
}) {
  return (
    <section className={styles.card}>
      <h3>{title}</h3>
      <div className={styles.donut}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <PieChart>
            <Pie
              data={entries}
              dataKey="value"
              nameKey="name"
              innerRadius="64%"
              outerRadius="86%"
              paddingAngle={3}
              stroke="none"
              isAnimationActive={false}
            >
              {entries.map((entry, index) => (
                <Cell key={entry.name} fill={colors[index % colors.length]} />
              ))}
            </Pie>
            <ChartTooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className={styles.donutTotal}>
          <strong>{format(total)}</strong>
          <span>{unit}</span>
        </div>
      </div>
      <ul className={styles.legend}>
        {entries.map((entry, index) => (
          <li key={entry.name}>
            <span>
              <i style={{ background: colors[index % colors.length] }} />
              {entry.name}
            </span>
            <strong>
              {format(entry.value)}{" "}
              <small>· {total ? ((entry.value / total) * 100).toFixed(1) : "0"}%</small>
            </strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function WebsiteAnalytics({
  language,
  token,
}: {
  language: string;
  token?: string;
}) {
  const vi = language === "vi";
  const t = (vietnamese: string, english: string) => (vi ? vietnamese : english);
  const number = (value: number, decimals = 0) =>
    new Intl.NumberFormat(vi ? "vi-VN" : "en-GB", { maximumFractionDigits: decimals }).format(
      value
    );
  const metricLabels: Record<string, string> = {
    sessions: t("Phiên truy cập", "Sessions"),
    pageviews: t("Lượt xem trang", "Pageviews"),
    engagementSeconds: t("Thời gian tương tác", "Engagement time"),
    bounceRate: t("Tỷ lệ thoát", "Bounce rate"),
    date: t("Ngày", "Date"),
  };
  const [record, setRecord] = useState<WebsiteAnalyticsRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<number | null>(null);
  const [view, setView] = useState("all");
  const [dailyPage, setDailyPage] = useState(1);
  const [dailyPageSize, setDailyPageSize] = useState(10);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AnalyticsData>(() => copyData(DEFAULT_WEBSITE_ANALYTICS));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const [modal, modalContext] = Modal.useModal();
  const savedData = record?.data ?? DEFAULT_WEBSITE_ANALYTICS;
  const dirty = JSON.stringify(draft) !== JSON.stringify(savedData);
  const validation = useMemo(() => websiteAnalyticsSchema.safeParse(draft), [draft]);
  const data = open && validation.success ? validation.data : savedData;
  const summary = useMemo(() => summarizeWebsiteAnalytics(data), [data]);
  const daily = useMemo(
    () => [...data.daily].sort((a, b) => a.date.localeCompare(b.date)),
    [data.daily]
  );
  const chartData = daily.map((row) => ({ ...row, name: dateLabel(row.date).slice(0, 5) }));
  const currentDailyPage = Math.min(
    dailyPage,
    Math.max(1, Math.ceil(daily.length / dailyPageSize))
  );
  const visibleDaily = daily.slice(
    (currentDailyPage - 1) * dailyPageSize,
    currentDailyPage * dailyPageSize
  );
  const range = `${dateLabel(ANALYTICS_PERIOD_START)} – ${dateLabel(ANALYTICS_PERIOD_END)}`;
  const groups = Array.from({ length: Math.ceil(daily.length / 5) }, (_, index) => {
    const rows = daily.slice(index * 5, index * 5 + 5);
    return {
      name: `${dateLabel(rows[0].date).slice(0, 5)}–${dateLabel(rows[rows.length - 1].date).slice(0, 5)}`,
      sessions: rows.reduce((sum, row) => sum + row.sessions, 0),
      pageviews: rows.reduce((sum, row) => sum + row.pageviews, 0),
    };
  });
  const breakdowns = getWebsiteAnalyticsBreakdowns(data);
  const sources = breakdowns.sources.map(({ key, value }) => ({
    name: sourceLabels[key as keyof typeof sourceLabels][vi ? 0 : 1],
    value,
  }));
  const devices = breakdowns.devices.map(({ key, value }) => ({
    name: deviceLabels[key as keyof typeof deviceLabels][vi ? 0 : 1],
    value,
  }));
  const pages = breakdowns.pages
    .map((page) => ({
      ...page,
      name: pageLabels[page.key][vi ? 0 : 1],
    }))
    .sort((a, b) => b.views - a.views);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => {
      controller.abort();
      if (active) {
        setLoadError(408);
        setLoading(false);
      }
    }, 15000);
    setLoading(true);
    setLoadError(null);
    apiClient
      .request<WebsiteAnalyticsRecord>(endpoint, {
        token,
        signal: controller.signal,
        cache: "no-store",
      })
      .then(async (response) => {
        if (!response.ok) {
          if (active) setLoadError(response.status);
          throw new Error(String(response.status));
        }
        const next = await response.json();
        const parsed = websiteAnalyticsSchema.safeParse(next?.data);
        if (!parsed.success || !Number.isInteger(next.version) || next.version < 1)
          throw new Error("Invalid analytics dataset");
        if (!controller.signal.aborted) setRecord({ ...next, data: parsed.data });
      })
      .catch(() => {
        if (active) setLoadError((current) => current ?? 0);
      })
      .finally(() => {
        clearTimeout(timeout);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [token, retry]);

  const openEditor = () => {
    setDraft(copyData(data));
    setSaveError("");
    setNotice("");
    setOpen(true);
  };
  const closeEditor = () => {
    if (saving) return;
    if (!dirty) {
      setOpen(false);
      return;
    }
    modal.confirm({
      zIndex: 1400,
      title: t("Bỏ các thay đổi chưa lưu?", "Discard unsaved changes?"),
      content: t(
        "Dữ liệu đang lưu trên server sẽ được giữ nguyên.",
        "The data saved on the server will be kept."
      ),
      okText: t("Bỏ thay đổi", "Discard"),
      cancelText: t("Tiếp tục chỉnh sửa", "Keep editing"),
      onOk: () => setOpen(false),
    });
  };
  const save = async () => {
    if (!record || !validation.success || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const response = await apiClient.put<WebsiteAnalyticsRecord>(
        endpoint,
        { data: validation.data, version: record.version },
        { token, signal: AbortSignal.timeout(15000) }
      );
      if (response.status === 409)
        throw new Error(
          t(
            "Dữ liệu đã được thay đổi ở phiên khác. Đóng drawer và tải lại trước khi lưu.",
            "Another session changed this dataset. Close the drawer and reload before saving."
          )
        );
      if (!response.ok)
        throw new Error(
          t(
            "Chưa lưu được dữ liệu. Hãy thử lại; các chỉnh sửa vẫn được giữ trong drawer.",
            "Unable to save. Try again; your edits are still in the drawer."
          )
        );
      const next = await response.json();
      const parsed = websiteAnalyticsSchema.safeParse(next.data);
      if (!parsed.success)
        throw new Error(
          t(
            "Phản hồi dữ liệu không hợp lệ. Vui lòng tải lại.",
            "Invalid server response. Please reload."
          )
        );
      setRecord({ ...next, data: parsed.data });
      setOpen(false);
      setNotice(
        t(
          "Đã lưu dữ liệu minh họa. Các biểu đồ đã được cập nhật.",
          "Demo data saved. Charts have been updated."
        )
      );
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : t("Không thể lưu dữ liệu.", "Unable to save.")
      );
    } finally {
      setSaving(false);
    }
  };
  const exportCsv = () => {
    const header = [
      "Date",
      "Sessions",
      "Pageviews",
      "Average engagement (seconds)",
      "Bounce rate (%)",
    ];
    const rows = daily.map((row) => [
      row.date,
      row.sessions,
      row.pageviews,
      row.engagementSeconds,
      row.bounceRate,
    ]);
    const csv = [header, ...rows].map((row) => row.join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "vietnam-parasports-analytics-demo.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const updateDay = (index: number, key: keyof AnalyticsDay, value: string) =>
    setDraft((current) => ({
      ...current,
      daily: current.daily.map((row, rowIndex) =>
        rowIndex === index
          ? { ...row, [key]: key === "date" ? value : value === "" ? NaN : Number(value) }
          : row
      ),
    }));
  const input = (
    value: number,
    label: string,
    onChange: (value: number) => void,
    max = 100_000_000
  ) => (
    <input
      className={styles.input}
      type="number"
      min="0"
      max={max}
      step={max === 100 || max === 86400 ? "0.1" : "1"}
      aria-label={label}
      value={Number.isFinite(value) ? value : ""}
      onChange={(event) => onChange(event.target.value === "" ? NaN : Number(event.target.value))}
    />
  );
  const visible = (name: string) => view === "all" || view === name;

  return (
    <section className={styles.analytics} aria-labelledby="website-analytics-title">
      {modalContext}
      <header className={styles.heading}>
        <div>
          <div className={styles.eyebrow}>
            <Globe2 size={14} />
            VIETNAM PARASPORTS <span>{t("Dữ liệu minh họa", "Demo data")}</span>
          </div>
          <h2 id="website-analytics-title">
            {t("Phân tích hoạt động website", "Website analytics")}
          </h2>
          <p>
            {t(
              "Theo dõi cách cộng đồng khám phá bộ môn, tìm câu lạc bộ và kết nối cùng thể thao người khuyết tật.",
              "See how the community discovers sports, finds clubs and connects with parasports."
            )}
          </p>
        </div>
        <div className={styles.period}>
          <CalendarDays size={16} />
          <span>
            {range}
            <small>
              {daily.length} {t("ngày · GMT+7", "days · GMT+7")}
            </small>
          </span>
        </div>
      </header>
      <div className={styles.toolbar}>
        <div
          className={styles.tabs}
          role="group"
          aria-label={t("Nhóm phân tích", "Analytics categories")}
        >
          {[
            ["all", t("Tổng quan", "Overview")],
            ["traffic", t("Lưu lượng", "Traffic")],
            ["engagement", t("Tương tác", "Engagement")],
            ["audience", t("Nguồn & thiết bị", "Audience")],
            ["content", t("Nội dung", "Content")],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.toolbarActions}>
          <Tooltip title={t("Tải lại dữ liệu đã lưu", "Reload saved data")}>
            <Button
              aria-label={t("Tải lại dữ liệu analytics", "Reload analytics data")}
              icon={<RefreshCw size={15} />}
              loading={loading}
              onClick={() => setRetry((value) => value + 1)}
            />
          </Tooltip>
          <Button disabled={loading} icon={<Download size={15} />} onClick={exportCsv}>
            {t("Xuất CSV", "Export CSV")}
          </Button>
        </div>
      </div>
      {loadError !== null && (
        <Alert
          type="warning"
          showIcon
          title={t("Chưa tải được dữ liệu đã lưu", "Saved data is unavailable")}
          description={`${
            loadError === 404
              ? t(
                  "API trên server chưa được cập nhật chức năng analytics.",
                  "The server API has not been updated with analytics."
                )
              : loadError === 503
                ? t(
                    "Bảng dữ liệu analytics trên server chưa sẵn sàng.",
                    "The server analytics table is not ready."
                  )
                : loadError === 408
                  ? t(
                      "API phản hồi quá lâu. Vui lòng thử tải lại.",
                      "The API timed out. Please reload."
                    )
                  : loadError === 403
                    ? t(
                        "Tài khoản hiện tại không có quyền chỉnh dữ liệu analytics.",
                        "This account cannot edit analytics data."
                      )
                    : t(
                        "Không thể kết nối API analytics.",
                        "Unable to connect to the analytics API."
                      )
          } ${
            record
              ? t(
                  "Đang hiển thị dữ liệu từ lần tải thành công trước.",
                  "Showing the last successfully loaded data."
                )
              : t(
                  "Đang hiển thị bản tham khảo; chỉ có thể chỉnh và lưu sau khi kết nối thành công.",
                  "Showing the reference preview; editing is available after a successful connection."
                )
          }`}
          action={
            <Button size="small" onClick={() => setRetry((value) => value + 1)}>
              {t("Tải lại", "Reload")}
            </Button>
          }
        />
      )}
      {notice && (
        <Alert type="success" showIcon title={notice} closable onClose={() => setNotice("")} />
      )}
      {loading ? (
        <div className={styles.card}>
          <Skeleton active paragraph={{ rows: 4 }} />
        </div>
      ) : (
        <>
          <div className={styles.metrics}>
            {[
              {
                label: t("Người dùng", "Users"),
                value: number(summary.users),
                unit: t("mới + quay lại", "new + returning"),
                icon: Users,
              },
              {
                label: t("Phiên truy cập", "Sessions"),
                value: number(summary.sessions),
                unit: t("tổng số phiên các ngày", "sum of daily sessions"),
                icon: Activity,
              },
              {
                label: t("Lượt xem trang", "Pageviews"),
                value: number(summary.pageviews),
                unit: t("tổng lượt xem các ngày", "sum of daily pageviews"),
                icon: Eye,
              },
              {
                label: t("Thời gian tương tác", "Engagement time"),
                value: `${number(summary.engagementSeconds, 1)}s`,
                unit: t("trung bình cộng các ngày", "arithmetic mean of daily values"),
                icon: Clock3,
              },
              {
                label: t("Tỷ lệ thoát", "Bounce rate"),
                value: `${number(summary.bounceRate, 1)}%`,
                unit: t("trung bình cộng các ngày", "arithmetic mean of daily values"),
                icon: LogOut,
              },
            ].map((metric) => (
              <div className={styles.metric} key={metric.label}>
                <span>
                  {metric.label}
                  <metric.icon size={17} />
                </span>
                <strong>{metric.value}</strong>
                <small>{metric.unit}</small>
              </div>
            ))}
          </div>
          {visible("traffic") && (
            <>
              <ChartCard
                title={t("Lưu lượng truy cập theo ngày", "Daily website traffic")}
                subtitle={t(
                  "Phiên truy cập và lượt xem trang trên hai trục riêng biệt.",
                  "Sessions and pageviews shown on separate axes."
                )}
              >
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={chartData} margin={{ left: -20, right: -12, top: 16 }}>
                    <defs>
                      <linearGradient id="analytics-sessions" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--admin-accent)" stopOpacity={0.2} />
                        <stop offset="100%" stopColor="var(--admin-accent)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      stroke="var(--admin-line)"
                      strokeDasharray="3 4"
                    />
                    <XAxis
                      dataKey="name"
                      tick={axis}
                      minTickGap={28}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis yAxisId="sessions" tick={axis} axisLine={false} tickLine={false} />
                    <YAxis
                      yAxisId="views"
                      orientation="right"
                      tick={axis}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ChartTooltip contentStyle={tooltipStyle} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      yAxisId="sessions"
                      dataKey="sessions"
                      name={t("Phiên truy cập", "Sessions")}
                      stroke="var(--admin-accent)"
                      fill="url(#analytics-sessions)"
                      strokeWidth={2.5}
                      isAnimationActive={false}
                    />
                    <Area
                      yAxisId="views"
                      dataKey="pageviews"
                      name={t("Lượt xem trang", "Pageviews")}
                      stroke="#729784"
                      fill="transparent"
                      strokeWidth={2.5}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard
                title={t("Lưu lượng theo giai đoạn", "Traffic by period")}
                subtitle={t(
                  "Tổng hợp từng nhóm 5 ngày, theo thứ tự thời gian.",
                  "Totals grouped into five-day periods, in chronological order."
                )}
              >
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={groups} margin={{ left: -16, top: 16 }}>
                    <CartesianGrid vertical={false} stroke="var(--admin-line)" />
                    <XAxis dataKey="name" tick={axis} axisLine={false} tickLine={false} />
                    <YAxis tick={axis} axisLine={false} tickLine={false} />
                    <ChartTooltip contentStyle={tooltipStyle} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="sessions"
                      name={t("Phiên truy cập", "Sessions")}
                      fill="var(--admin-accent)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={48}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="pageviews"
                      name={t("Lượt xem trang", "Pageviews")}
                      fill="#729784"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={48}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </>
          )}
          {visible("engagement") && (
            <div className={styles.two}>
              {(
                [
                  [
                    "engagementSeconds",
                    t("Thời gian tương tác theo ngày", "Daily engagement time"),
                    t("Thời gian tương tác trung bình · giây", "Average engagement time · seconds"),
                    colors[0],
                  ],
                  [
                    "bounceRate",
                    t("Tỷ lệ thoát theo ngày", "Daily bounce rate"),
                    t("Tỷ lệ thoát · phần trăm", "Bounce rate · percent"),
                    colors[2],
                  ],
                ] as const
              ).map(([key, title, caption, color]) => (
                <ChartCard key={key} title={title} subtitle={caption}>
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <LineChart data={chartData} margin={{ left: -20, top: 16 }}>
                      <CartesianGrid
                        vertical={false}
                        stroke="var(--admin-line)"
                        strokeDasharray="3 4"
                      />
                      <XAxis
                        dataKey="name"
                        tick={axis}
                        minTickGap={35}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={axis}
                        domain={key === "bounceRate" ? [0, 100] : [0, "auto"]}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ChartTooltip contentStyle={tooltipStyle} />
                      <Line
                        dataKey={key}
                        name={title}
                        stroke={color}
                        strokeWidth={2.5}
                        dot={false}
                        activeDot={{ r: 4 }}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>
              ))}
            </div>
          )}
          {visible("audience") && (
            <div className={styles.three}>
              <Distribution
                title={t("Nguồn truy cập", "Traffic sources")}
                entries={sources}
                total={breakdowns.sourceTotal}
                unit={t("phiên truy cập", "sessions")}
                format={number}
              />
              <Distribution
                title={t("Thiết bị truy cập", "Devices")}
                entries={devices}
                total={breakdowns.deviceTotal}
                unit={t("phiên truy cập", "sessions")}
                format={number}
              />
              <Distribution
                title={t("Cơ cấu người dùng", "User types")}
                entries={[
                  { name: t("Người dùng mới", "New users"), value: data.users.new },
                  {
                    name: t("Người dùng quay lại", "Returning users"),
                    value: data.users.returning,
                  },
                ]}
                total={summary.users}
                unit={t("người dùng", "users")}
                format={number}
              />
            </div>
          )}
          {visible("content") && (
            <section className={styles.card}>
              <div className={styles.sectionHeading}>
                <div>
                  <h3>{t("Nội dung được quan tâm", "Most viewed content")}</h3>
                  <p className={styles.caption}>
                    {t(
                      "Khám phá nhu cầu tìm câu lạc bộ, bộ môn và tin tức của cộng đồng.",
                      "Explore community interest in clubs, sports and news."
                    )}
                  </p>
                </div>
                <span>
                  {number(breakdowns.pageTotal)} {t("lượt xem nhóm trang", "page group views")}
                </span>
              </div>
              <div className={styles.contentGrid}>
                <div className={styles.ranking}>
                  {pages.map((page) => (
                    <div key={page.key}>
                      <div>
                        <span>{page.name}</span>
                        <strong>{number(page.views)}</strong>
                      </div>
                      <div className={styles.track}>
                        <span
                          style={{
                            width: `${pages[0].views ? (page.views / pages[0].views) * 100 : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <caption className={styles.srOnly}>
                      {t("Chi tiết nội dung được xem", "Content view details")}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">{t("Trang", "Page")}</th>
                        <th scope="col">{t("Lượt xem", "Views")}</th>
                        <th scope="col">{t("Thời gian TB", "Avg. time")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pages.map((page) => (
                        <tr key={page.key}>
                          <th scope="row">{page.name}</th>
                          <td>{number(page.views)}</td>
                          <td>{number(page.engagementSeconds)}s</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
          <section className={styles.card} aria-labelledby="analytics-daily-heading">
            <div className={styles.sectionHeading}>
              <div>
                <h3 id="analytics-daily-heading">{t("Dữ liệu theo ngày", "Daily data")}</h3>
                <p className={styles.caption}>{range}</p>
              </div>
              <Tooltip title={t("Cài đặt dữ liệu minh họa", "Configure demo data")}>
                <Button
                  aria-label={t("Cài đặt dữ liệu theo ngày", "Configure daily data")}
                  disabled={!record || loading}
                  icon={<Settings2 size={18} />}
                  onClick={openEditor}
                />
              </Tooltip>
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <caption className={styles.srOnly}>
                  {t("Dữ liệu truy cập website theo ngày", "Daily website analytics")}
                </caption>
                <thead>
                  <tr>
                    {[
                      t("Ngày", "Date"),
                      t("Phiên truy cập", "Sessions"),
                      t("Lượt xem trang", "Pageviews"),
                      t("Tương tác TB", "Avg. engagement"),
                      t("Tỷ lệ thoát", "Bounce rate"),
                    ].map((label) => (
                      <th key={label} scope="col">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleDaily.map((day) => (
                    <tr key={day.date}>
                      <th scope="row">{dateLabel(day.date)}</th>
                      <td>{number(day.sessions)}</td>
                      <td>{number(day.pageviews)}</td>
                      <td>{number(day.engagementSeconds, 1)}s</td>
                      <td>{number(day.bounceRate, 1)}%</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">{t("Tổng / trung bình", "Total / average")}</th>
                    <td>{number(summary.sessions)}</td>
                    <td>{number(summary.pageviews)}</td>
                    <td>{number(summary.engagementSeconds, 1)}s</td>
                    <td>{number(summary.bounceRate, 1)}%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className={styles.pagination}>
              <Pagination
                aria-label={t("Phân trang dữ liệu theo ngày", "Daily data pagination")}
                current={currentDailyPage}
                pageSize={dailyPageSize}
                total={daily.length}
                pageSizeOptions={[5, 10, 20]}
                showSizeChanger
                responsive
                showTotal={(total, bounds) =>
                  t(
                    `${bounds[0]}–${bounds[1]} / ${total} ngày`,
                    `${bounds[0]}–${bounds[1]} of ${total} days`
                  )
                }
                onChange={(page, size) => {
                  setDailyPage(size === dailyPageSize ? page : 1);
                  setDailyPageSize(size);
                }}
              />
            </div>
          </section>
          <footer className={styles.footnote}>
            <span>
              {t(
                "Số trên biểu đồ và bảng bằng đúng số đã nhập. Thẻ tổng quan cộng số liệu theo ngày; thời gian và tỷ lệ thoát lấy trung bình cộng các ngày. Mỗi biểu đồ tròn tính phần trăm trên tổng số của chính biểu đồ đó.",
                "Charts and tables use your exact inputs. Overview totals sum the daily rows; time and bounce rate use daily arithmetic means. Each pie chart calculates percentages from its own total."
              )}
            </span>
            <span>
              {record
                ? `${t("Cập nhật", "Updated")}: ${new Date(record.updatedAt).toLocaleString(vi ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh" })}`
                : t(
                    "Bản xem trước · chưa kết nối dữ liệu đã lưu",
                    "Preview · saved data not connected"
                  )}
            </span>
          </footer>
        </>
      )}
      <Drawer
        zIndex={1300}
        title={t("Cài đặt dữ liệu minh họa", "Configure demo data")}
        open={open}
        onClose={closeEditor}
        size="min(1080px, 100vw)"
        closable={!saving}
        mask={{ closable: !saving }}
        keyboard={!saving}
        className={styles.drawer}
        footer={
          <div className={styles.drawerFooter}>
            <Button
              icon={<RotateCcw size={15} />}
              disabled={saving}
              onClick={() =>
                modal.confirm({
                  zIndex: 1400,
                  title: t("Khôi phục bộ dữ liệu mẫu?", "Restore the reference dataset?"),
                  content: t(
                    "Thay đổi chỉ được lưu vào database khi bạn bấm Lưu thay đổi.",
                    "Changes reach the database only when you choose Save changes."
                  ),
                  onOk: () => setDraft(copyData(DEFAULT_WEBSITE_ANALYTICS)),
                  okText: t("Khôi phục", "Restore"),
                  cancelText: t("Hủy", "Cancel"),
                })
              }
            >
              {t("Khôi phục mẫu", "Restore sample")}
            </Button>
            <div>
              <Button disabled={saving} onClick={closeEditor}>
                {t("Hủy", "Cancel")}
              </Button>
              <Button
                type="primary"
                loading={saving}
                disabled={!record || !validation.success || !dirty}
                icon={<Save size={15} />}
                onClick={save}
              >
                {t("Áp dụng và lưu", "Apply and save")}
              </Button>
            </div>
          </div>
        }
      >
        <p className={styles.editorIntro}>
          {t(
            "Chỉnh bộ dữ liệu giả định dùng cho dashboard. Các thay đổi được lưu trong bảng riêng, không thay đổi người dùng, câu lạc bộ hay hoạt động thực tế.",
            "Edit the simulated dashboard dataset. Changes are stored in a separate table and do not alter real users, clubs or activity."
          )}
        </p>
        <Alert
          type="info"
          showIcon
          title={t(
            "Nhập số nào, hiển thị đúng số đó",
            "Your exact inputs appear in charts and tables"
          )}
          description={t(
            "Bản nháp hợp lệ cập nhật biểu đồ và bảng ngay. Bấm Áp dụng và lưu để giữ số liệu khi tải lại; Hủy để trở về dữ liệu đã lưu. Nguồn, thiết bị và nội dung được nhập độc lập, không tự chia lại theo tỷ trọng.",
            "Valid draft edits update charts and tables immediately. Apply and save keeps them after reload; Cancel restores saved data. Sources, devices and content are independent exact counts, never proportionally rescaled."
          )}
        />
        {validation.success && (
          <div className={styles.preview} aria-live="polite">
            <span>
              {t("Tổng phiên các ngày", "Daily sessions total")}
              <output>{number(summary.sessions)}</output>
            </span>
            <span>
              {t("Tổng lượt xem các ngày", "Daily pageviews total")}
              <output>{number(summary.pageviews)}</output>
            </span>
            <span>
              {t("Tổng lượt xem nhóm trang", "Page group views total")}
              <output>{number(breakdowns.pageTotal)}</output>
            </span>
          </div>
        )}
        {!record && (
          <Alert
            showIcon
            type="warning"
            title={t(
              "Đang xem bản mẫu. Cần kết nối API và khởi tạo bảng trước khi lưu.",
              "Preview mode. Connect the API and initialize the table before saving."
            )}
          />
        )}
        {saveError && <Alert showIcon type="error" title={saveError} />}
        {!validation.success && (
          <Alert
            showIcon
            type="error"
            title={t("Kiểm tra dữ liệu trước khi lưu", "Check the data before saving")}
            description={validation.error.issues
              .slice(0, 3)
              .map((issue) => {
                const row =
                  typeof issue.path[1] === "number"
                    ? `${t("Dòng", "Row")} ${issue.path[1] + 1}`
                    : "";
                const field = metricLabels[String(issue.path[2])] || t("Dữ liệu", "Data");
                const message =
                  issue.code === "custom"
                    ? issue.message
                    : t(
                        "Kiểm tra ngày hợp lệ, số không âm và tỷ lệ thoát trong khoảng 0–100%.",
                        "Use valid dates, nonnegative numbers and a bounce rate between 0 and 100%."
                      );
                return `${[row, field].filter(Boolean).join(" · ")}: ${message}`;
              })
              .join(" · ")}
          />
        )}
        <fieldset disabled={saving} className={styles.editorFields}>
          <Tabs
            items={[
              {
                key: "daily",
                label: t("Dữ liệu theo ngày", "Daily data"),
                children: (
                  <>
                    <p className={styles.caption}>
                      {t(
                        "Kỳ 01/12/2026–11/12/2026, ngày/tháng/năm. Mỗi dòng đi thẳng vào điểm dữ liệu cùng ngày trên biểu đồ và bảng. Tổng phiên/lượt xem = cộng các ngày; thời gian và tỷ lệ thoát tổng quan = cộng các giá trị rồi chia số ngày đang có. Không nhân theo số phiên.",
                        "Reporting period: 1–11 December 2026, day/month/year. Each row maps directly to the same date in charts and tables. Sessions/views are summed; overview time and bounce rate are the arithmetic means of the daily values, without session weighting."
                      )}
                    </p>
                    <div className={styles.tableWrap}>
                      <table className={`${styles.table} ${styles.editTable}`}>
                        <thead>
                          <tr>
                            {[
                              t("Ngày", "Date"),
                              t("Phiên", "Sessions"),
                              t("Lượt xem", "Views"),
                              t("Tương tác (giây)", "Engagement (sec)"),
                              t("Thoát (%)", "Bounce (%)"),
                              t("Xóa", "Delete"),
                            ].map((label) => (
                              <th key={label} scope="col">
                                {label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {draft.daily.map((day, index) => (
                            <tr key={index}>
                              <td>
                                <DatePicker
                                  className={styles.dateInput}
                                  aria-label={`${t("Ngày dòng", "Date row")} ${index + 1}`}
                                  format="DD/MM/YYYY"
                                  allowClear={false}
                                  minDate={dayjs(ANALYTICS_PERIOD_START)}
                                  maxDate={dayjs(ANALYTICS_PERIOD_END)}
                                  styles={{ popup: { root: { zIndex: 1500 } } }}
                                  value={dayjs(day.date)}
                                  onChange={(value) =>
                                    updateDay(index, "date", value?.format("YYYY-MM-DD") || "")
                                  }
                                />
                              </td>
                              {(
                                [
                                  "sessions",
                                  "pageviews",
                                  "engagementSeconds",
                                  "bounceRate",
                                ] as const
                              ).map((key) => (
                                <td key={key}>
                                  {input(
                                    day[key],
                                    `${metricLabels[key]} ${t("dòng", "row")} ${index + 1}`,
                                    (value) => updateDay(index, key, String(value)),
                                    key === "bounceRate"
                                      ? 100
                                      : key === "engagementSeconds"
                                        ? 86400
                                        : 100_000_000
                                  )}
                                </td>
                              ))}
                              <td>
                                <Button
                                  aria-label={`${t("Xóa dòng", "Delete row")} ${index + 1}`}
                                  type="text"
                                  danger
                                  icon={<Trash2 size={15} />}
                                  disabled={draft.daily.length === 1}
                                  onClick={() =>
                                    setDraft((current) => ({
                                      ...current,
                                      daily: current.daily.filter(
                                        (_, rowIndex) => rowIndex !== index
                                      ),
                                    }))
                                  }
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <Button
                      className={styles.addDay}
                      disabled={draft.daily.length >= ANALYTICS_PERIOD_DAYS}
                      icon={<Plus size={15} />}
                      onClick={() => {
                        const dates = new Set(draft.daily.map((day) => day.date));
                        const date = DEFAULT_WEBSITE_ANALYTICS.daily.find(
                          (day) => !dates.has(day.date)
                        )?.date;
                        if (!date) return;
                        setDraft((current) => ({
                          ...current,
                          daily: [
                            ...current.daily,
                            {
                              date,
                              sessions: 0,
                              pageviews: 0,
                              engagementSeconds: 0,
                              bounceRate: 0,
                            },
                          ],
                        }));
                      }}
                    >
                      {t("Thêm ngày", "Add day")}
                    </Button>
                  </>
                ),
              },
              {
                key: "audience",
                label: t("Nguồn & người dùng", "Sources & audience"),
                children: (
                  <>
                    <p className={styles.caption}>
                      {t(
                        "Nhập đúng số phiên cho từng nguồn và thiết bị: nhập 500 thì biểu đồ hiển thị 500. Tổng ở giữa mỗi biểu đồ là tổng các ô của nhóm đó; phần trăm = số của ô ÷ tổng nhóm × 100. Tổng người dùng = người mới + người quay lại.",
                        "Enter exact counts per source/device: entering 500 displays 500. Each chart center is the sum of its entries; percentage = entry ÷ group total × 100. Total users = new + returning users."
                      )}
                    </p>
                    <div className={styles.editorGrid}>
                      <section>
                        <h3>{t("Nguồn truy cập", "Traffic sources")}</h3>
                        {(Object.keys(sourceLabels) as (keyof typeof sourceLabels)[]).map((key) => (
                          <label key={key}>
                            {sourceLabels[key][vi ? 0 : 1]}
                            {input(draft.sources[key], sourceLabels[key][vi ? 0 : 1], (value) =>
                              setDraft((current) => ({
                                ...current,
                                sources: { ...current.sources, [key]: value },
                              }))
                            )}
                          </label>
                        ))}
                      </section>
                      <section>
                        <h3>{t("Thiết bị", "Devices")}</h3>
                        {(Object.keys(deviceLabels) as (keyof typeof deviceLabels)[]).map((key) => (
                          <label key={key}>
                            {deviceLabels[key][vi ? 0 : 1]}
                            {input(draft.devices[key], deviceLabels[key][vi ? 0 : 1], (value) =>
                              setDraft((current) => ({
                                ...current,
                                devices: { ...current.devices, [key]: value },
                              }))
                            )}
                          </label>
                        ))}
                      </section>
                      <section>
                        <h3>{t("Người dùng", "Users")}</h3>
                        {(["new", "returning"] as const).map((key) => (
                          <label key={key}>
                            {key === "new"
                              ? t("Người dùng mới", "New users")
                              : t("Người dùng quay lại", "Returning users")}
                            {input(
                              draft.users[key],
                              key === "new"
                                ? t("Người dùng mới", "New users")
                                : t("Người dùng quay lại", "Returning users"),
                              (value) =>
                                setDraft((current) => ({
                                  ...current,
                                  users: { ...current.users, [key]: value },
                                }))
                            )}
                          </label>
                        ))}
                      </section>
                    </div>
                  </>
                ),
              },
              {
                key: "content",
                label: t("Nội dung", "Content"),
                children: (
                  <>
                    <p className={styles.caption}>
                      {t(
                        "Lượt xem và thời gian của mỗi trang được hiển thị đúng như số nhập. Ví dụ nhập 500 lượt xem, 90 giây: cả bảng và biểu đồ trang đó dùng 500 và 90 giây. Các số này không đổi khi sửa số liệu theo ngày.",
                        "Each page uses your exact views and time. Enter 500 views and 90 seconds: its chart/table use exactly 500 and 90 seconds. Editing daily totals does not change these numbers."
                      )}
                    </p>
                    <div className={styles.tableWrap}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            <th>{t("Nhóm trang", "Page group")}</th>
                            <th>{t("Lượt xem", "Views")}</th>
                            <th>{t("Tương tác (giây)", "Engagement (sec)")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {draft.pages.map((page, index) => (
                            <tr key={page.key}>
                              <th scope="row">{pageLabels[page.key][vi ? 0 : 1]}</th>
                              <td>
                                {input(
                                  page.views,
                                  `${pageLabels[page.key][vi ? 0 : 1]} views`,
                                  (value) =>
                                    setDraft((current) => ({
                                      ...current,
                                      pages: current.pages.map((row, i) =>
                                        i === index ? { ...row, views: value } : row
                                      ),
                                    }))
                                )}
                              </td>
                              <td>
                                {input(
                                  page.engagementSeconds,
                                  `${pageLabels[page.key][vi ? 0 : 1]} seconds`,
                                  (value) =>
                                    setDraft((current) => ({
                                      ...current,
                                      pages: current.pages.map((row, i) =>
                                        i === index ? { ...row, engagementSeconds: value } : row
                                      ),
                                    })),
                                  86400
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ),
              },
            ]}
          />
        </fieldset>
      </Drawer>
    </section>
  );
}
