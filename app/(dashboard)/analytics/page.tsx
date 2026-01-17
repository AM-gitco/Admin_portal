"use client";
import { useEffect, useState, useMemo } from "react";
import { collection, query, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Sale } from "@/types";
import { Card, Input } from "@/components/ui/Shared";
import { CalendarDateRangePicker } from "@/components/ui/CalendarDateRangePicker";

import {
    Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, PointElement, LineElement, ArcElement
} from "chart.js";
import { Line, Bar, Doughnut } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, PointElement, LineElement, ArcElement);

export default function AnalyticsPage() {
    const [sales, setSales] = useState<Sale[]>([]);
    const [filter, setFilter] = useState("thisMonth");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    // Monthly Profit Trend (Last 12 Months)
    const months = useMemo(() => {
        const result = [];
        for (let i = 11; i >= 0; i--) {
            const d = new Date();
            d.setMonth(d.getMonth() - i);
            result.push({
                key: d.toISOString().slice(0, 7), // YYYY-MM
                label: d.toLocaleDateString([], { month: 'short', year: 'numeric' })
            });
        }
        return result;
    }, []);

    useEffect(() => {
        // ... load sales logic remaining same
        const q = query(collection(db, "sales"));
        const unsub = onSnapshot(q, (snap) => {
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Sale[];
            const oneYearAgo = Date.now() - 365 * 24 * 60 * 60 * 1000;
            const filtered = data.filter(s => s.createdAt >= oneYearAgo);
            setSales(filtered);
        });
        return () => unsub();
    }, []);

    const filteredSales = useMemo(() => {
        if (filter === "custom") {
            const from = fromDate ? new Date(fromDate).getTime() : 0;
            const to = toDate ? new Date(toDate).getTime() + 86400000 : Infinity; // +1 day to include end date
            return sales.filter(s => s.createdAt >= from && s.createdAt < to);
        }

        const now = new Date();
        const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const thisYearStart = new Date(now.getFullYear(), 0, 1);

        return sales.filter(s => {
            const d = new Date(s.createdAt);
            if (filter === "thisMonth") return d >= thisMonthStart;
            if (filter === "lastMonth") return d >= lastMonthStart && d < thisMonthStart;
            if (filter === "thisYear") return d >= thisYearStart;
            return true;
        });
    }, [sales, filter, fromDate, toDate]);

    // 4. Detailed Summary Metrics
    const summaryMetrics = useMemo(() => {
        const totalSales = filteredSales.length;
        const totalRevenue = filteredSales.reduce((sum, s) => sum + s.finance.totalSell, 0);
        const totalProfit = filteredSales.reduce((sum, s) => sum + s.finance.totalProfit, 0);
        const avgOrderValue = totalSales > 0 ? totalRevenue / totalSales : 0;

        // Find busiest day
        const dayCounts: Record<string, number> = {};
        filteredSales.forEach(s => {
            const day = new Date(s.createdAt).toLocaleDateString('en-US', { weekday: 'long' });
            dayCounts[day] = (dayCounts[day] || 0) + 1;
        });
        const busiestDay = Object.entries(dayCounts).sort((a, b) => b[1] - a[1])[0] || ["N/A", 0];

        return { totalSales, totalRevenue, totalProfit, avgOrderValue, busiestDay };
    }, [filteredSales]);

    if (sales.length === 0) return (
        <div className="flex flex-col items-center justify-center p-20 text-slate-400">
            <div className="animate-pulse mb-4 text-4xl">📊</div>
            <p className="text-sm font-medium">Crunching your numbers...</p>
        </div>
    );

    const monthlyProfitData = months.map((m: { key: string }) => {
        let profit = 0;
        sales.forEach(s => {
            const sDate = new Date(s.createdAt).toISOString().slice(0, 7);
            if (sDate === m.key) profit += s.finance.totalProfit;
        });
        return profit;
    });

    // 1. Top Customers
    const customerStats: Record<string, number> = {};
    filteredSales.forEach(s => {
        customerStats[s.client.name] = (customerStats[s.client.name] || 0) + s.finance.totalProfit;
    });
    const topCustomers = Object.entries(customerStats).sort((a, b) => b[1] - a[1]).slice(0, 5);

    const customerData = {
        labels: topCustomers.map(c => c[0]),
        datasets: [{
            label: "Profit Generated",
            data: topCustomers.map(c => c[1]),
            backgroundColor: "rgba(16, 185, 129, 0.6)",
            borderColor: "#10b981",
            borderWidth: 1,
            borderRadius: 5
        }]
    };

    // 2. Top Tools
    const toolCounts: Record<string, number> = {};
    filteredSales.forEach(s => s.items.forEach(i => {
        toolCounts[i.name] = (toolCounts[i.name] || 0) + 1;
    }));
    const topTools = Object.entries(toolCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);

    const toolData = {
        labels: topTools.map(t => t[0]),
        datasets: [{
            label: "Units Sold",
            data: topTools.map(t => t[1]),
            backgroundColor: "rgba(99, 102, 241, 0.6)",
            borderColor: "#6366f1",
            borderWidth: 1,
            borderRadius: 5
        }]
    };

    // 3. Inventory Sales (Profit Share)
    const inventoryStats: Record<string, number> = {};
    filteredSales.forEach(s => s.items.forEach(i => {
        // Group by Inventory name (assuming exact match)
        inventoryStats[i.name] = (inventoryStats[i.name] || 0) + (i.sell - i.cost);
    }));
    const topInventory = Object.entries(inventoryStats).sort((a, b) => b[1] - a[1]).slice(0, 5);

    const inventoryData = {
        labels: topInventory.map(t => t[0]),
        datasets: [{
            label: "Net Profit",
            data: topInventory.map(t => t[1]),
            backgroundColor: ["#f59e0b", "#f97316", "#ef4444", "#ec4899", "#8b5cf6"],
            borderWidth: 0,
        }]
    };



    return (
        <div className="space-y-8 pb-10">
            {/* Header Section */}
            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
                <div>
                    <h2 className="text-xl font-bold text-[var(--foreground)]">Business Analytics</h2>
                    <p className="text-xs text-slate-500">Insights into your sales, customers, and inventory performance.</p>
                </div>
                <div className="flex flex-col px-2 py-2 sm:flex-row items-center gap-3 w-full xl:w-auto">
                    <div className="flex flex-wrap gap-1 p-2 rounded-lg border border-[var(--border)] w-full sm:w-auto bg-[var(--card)] justify-center sm:justify-start">
                        {["thisMonth", "lastMonth", "thisYear", "all", "custom"].map(f => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`flex-1 sm:flex-none px-2 py-1.5 sm:px-3 text-[9px] sm:text-[10px] lg:text-xs font-bold uppercase tracking-wider rounded-lg transition-all cursor-pointer whitespace-nowrap ${filter === f ? "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 shadow-sm border border-indigo-100 dark:border-indigo-900/50" : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"}`}
                            >
                                {f === "thisMonth" ? "This Month" : f === "lastMonth" ? "Last Month" : f === "thisYear" ? "This Year" : f === "custom" ? "Custom" : "All Time"}
                            </button>
                        ))}
                    </div>

                    {filter === "custom" && (
                        <div className="flex-1 min-w-[300px]">
                            <CalendarDateRangePicker
                                from={fromDate}
                                to={toDate}
                                onFromChange={setFromDate}
                                onToChange={setToDate}
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="p-4 border-l-4 border-l-indigo-500">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Orders</p>
                    <p className="text-xl sm:text-2xl font-black text-slate-700 dark:text-indigo-500 mt-1">{summaryMetrics.totalSales}</p>
                </Card>
                <Card className="p-4 border-l-4 border-l-emerald-500">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Profit</p>
                    <p className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                        PKR {summaryMetrics.totalProfit.toLocaleString()}
                    </p>
                </Card>
                <Card className="p-4 border-l-4 border-l-amber-500">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Avg. Order Value</p>
                    <p className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                        PKR {Math.round(summaryMetrics.avgOrderValue).toLocaleString()}
                    </p>
                </Card>
                <Card className="p-4 border-l-4 border-l-purple-500">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Busiest Day</p>
                    <p className="text-xl sm:text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">
                        {summaryMetrics.busiestDay[0]}
                    </p>
                </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {/* Top Customers */}
                <Card className="lg:col-span-1 min-w-0 p-3 sm:p-5">
                    <h3 className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase mb-2 sm:mb-4">Top Customers</h3>
                    <div className="h-48 sm:h-72 lg:h-96 w-full relative">
                        <Bar
                            data={customerData}
                            options={{
                                indexAxis: 'y',
                                responsive: true,
                                maintainAspectRatio: false,
                                plugins: { legend: { display: false } },
                                scales: {
                                    x: { grid: { display: false }, ticks: { font: { size: 6 } } },
                                    y: { grid: { display: false }, ticks: { font: { size: 6 } } }
                                }
                            }}
                        />
                    </div>
                </Card>

                {/* Top Tools */}
                <Card className="lg:col-span-1 min-w-0 p-3 sm:p-5">
                    <h3 className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase mb-2 sm:mb-4">Top Selling Tools</h3>
                    <div className="h-48 sm:h-72 lg:h-80 w-full relative">
                        <Bar
                            data={toolData}
                            options={{
                                responsive: true,
                                maintainAspectRatio: false,
                                plugins: { legend: { display: false } },
                                scales: {
                                    x: { grid: { display: false }, ticks: { font: { size: 6 } } },
                                    y: { grid: { display: false }, ticks: { font: { size: 6 } } }
                                }
                            }}
                        />
                    </div>
                </Card>

                {/* Inventory Profit Share */}
                <Card className="lg:col-span-1 min-w-0 p-3 sm:p-5">
                    <h3 className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase mb-2 sm:mb-4">Inventory Profit Share</h3>
                    <div className="h-48 sm:h-64 lg:h-72 w-full relative flex justify-center">
                        <Doughnut
                            data={inventoryData}
                            options={{
                                responsive: true,
                                maintainAspectRatio: false,
                                plugins: { legend: { position: 'right', labels: { boxWidth: 6, font: { size: 6 }, padding: 4 } } },
                                layout: { padding: 0 }
                            }}
                        />
                    </div>
                </Card>
            </div>

            {/* Monthly Trend */}
            <Card className="p-3 sm:p-5">
                <h3 className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase mb-2 sm:mb-4">12-Month Profit Trend</h3>
                <div className="h-48 sm:h-72 lg:h-[400px] w-full relative">
                    <Line
                        data={{
                            labels: months.map((m: { label: string }) => m.label),
                            datasets: [{
                                label: "Monthly Profit",
                                data: monthlyProfitData, // Existing logic
                                borderColor: "#6366f1",
                                backgroundColor: "rgba(99, 102, 241, 0.1)",
                                tension: 0.4,
                                fill: true,
                            }]
                        }}
                        options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: { legend: { display: false } },
                            scales: {
                                y: { grid: { color: "rgba(0,0,0,0.05)" }, ticks: { font: { size: 6 } } },
                                x: { grid: { display: false }, ticks: { font: { size: 6 } } }
                            }
                        }}
                    />
                </div>
            </Card>
        </div>
    );
}
