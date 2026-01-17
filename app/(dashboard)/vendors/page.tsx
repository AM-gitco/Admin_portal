"use client";

import { useState, useMemo } from "react";
import { useVendors } from "@/context/VendorContext";
import { useSales } from "@/context/SalesContext";
import { Card, Button, Input } from "@/components/ui/Shared";
import { FaUserTag, FaPlus, FaTrash, FaPen, FaMoneyBillWave, FaCheck, FaRotateLeft, FaTableList, FaAddressCard, FaUserCheck, FaUserSlash, FaXmark } from "react-icons/fa6";
import { Vendor, Sale } from "@/types";
import { db } from "@/lib/firebase";
import { doc, updateDoc, writeBatch } from "firebase/firestore";

import { useToast } from "@/context/ToastContext";

export default function VendorsPage() {
    const { vendors, loading, addVendor, updateVendor, deleteVendor } = useVendors();
    const { sales } = useSales();
    const { showToast, confirm } = useToast();

    const [isEditing, setIsEditing] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<Partial<Vendor>>({});
    const [viewMode, setViewMode] = useState<"card" | "table">("card");

    const [newVendor, setNewVendor] = useState({ name: "", phone: "" });

    const handleAdd = async () => {
        if (!newVendor.name || !newVendor.phone) return showToast("Name and Phone are required", "error");
        await addVendor({ ...newVendor, status: "Paid", isMe: false });
        setNewVendor({ name: "", phone: "" });
        showToast("Vendor added successfully", "success");
    };

    const handleSetMe = async (vendorId: string) => {
        const ok = await confirm({
            title: "Set 'Me' Vendor",
            message: "This will mark this vendor as your identity for profit calculations. Only one vendor can be 'Me' at a time.",
            confirmText: "Set as Me",
            variant: "primary"
        });

        if (ok) {
            try {
                const batch = writeBatch(db);
                vendors.forEach(v => {
                    const vRef = doc(db, "vendors", v.id!);
                    batch.update(vRef, { isMe: v.id === vendorId });
                });
                await batch.commit();
                showToast("'Me' vendor updated", "success");
            } catch (e) {
                showToast("Error setting 'Me' vendor", "error");
            }
        }
    };

    const handleUpdate = async () => {
        if (isEditing) {
            await updateVendor(isEditing, editForm);
            setIsEditing(null);
            showToast("Vendor updated", "success");
        }
    };

    const handleDeleteClick = async (id: string, name: string) => {
        const ok = await confirm({
            title: "Delete Vendor",
            message: `Are you sure you want to delete "${name}"? This will not remove their historical sales data.`,
            confirmText: "Delete Vendor",
            variant: "danger"
        });

        if (ok) {
            await deleteVendor(id);
            showToast("Vendor deleted", "success");
        }
    };

    // Calculate pending dues per vendor from sales
    const vendorSales = useMemo(() => {
        const mapping: Record<string, Sale[]> = {};
        sales.forEach(sale => {
            const name = sale.vendor.name.toUpperCase();
            if (!mapping[name]) mapping[name] = [];
            mapping[name].push(sale);
        });
        return mapping;
    }, [sales]);

    const handleMarkPaid = async (saleId: string) => {
        try {
            await updateDoc(doc(db, "sales", saleId), {
                "vendor.status": "Paid"
            });
            showToast("Payment status updated", "success");
        } catch (e) {
            showToast("Error updating status", "error");
        }
    };

    const [viewingDues, setViewingDues] = useState<string | null>(null);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <h2 className="text-xl font-bold">Manage Vendors</h2>
                <div className="flex p-1.5 rounded-xl  border border-slate-200 dark:border-slate-700/50 self-end sm:self-auto">
                    <button
                        onClick={() => setViewMode("card")}
                        className={`p-2 px-4 rounded-lg flex items-center gap-2 text-xs font-bold transition cursor-pointer ${viewMode === "card" ? "bg-indigo-100 dark:bg-indigo-900/30 shadow-sm text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800" : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"}`}
                    >
                        <FaAddressCard /> Card View
                    </button>
                    <button
                        onClick={() => setViewMode("table")}
                        className={`p-2 px-4 rounded-lg flex items-center gap-2 text-xs font-bold transition cursor-pointer ${viewMode === "table" ? "bg-indigo-100 dark:bg-indigo-900/30 shadow-sm text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800" : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"}`}
                    >
                        <FaTableList /> Table View
                    </button>

                </div>
            </div>

            <Card>
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <FaUserTag className="text-indigo-500" /> Add New Vendor
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <Input label="Vendor Name" value={newVendor.name} onChange={(e) => setNewVendor({ ...newVendor, name: e.target.value })} />
                    <Input label="Contact Number" value={newVendor.phone} onChange={(e) => setNewVendor({ ...newVendor, phone: e.target.value })} />
                    <div className="flex items-end">
                        <Button onClick={handleAdd} variant="success" className="btn-save"><FaPlus /> Add Vendor</Button>
                    </div>
                </div>
            </Card>

            {viewMode === "card" ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {vendors.map(vendor => {
                        const unpaidSales = vendorSales[vendor.name.toUpperCase()]?.filter(s => s.vendor.status !== "Paid") || [];
                        const totalDues = unpaidSales.reduce((acc, s) => acc + s.finance.totalCost, 0);

                        return (
                            <Card key={vendor.id} className={`relative group transition-all border-2 ${vendor.isMe ? "border-indigo-500/50 bg-indigo-50/10" : "border-transparent"}`}>
                                {vendor.isMe && (
                                    <div className="absolute -top-2 -right-2 bg-indigo-500 text-white p-1 px-2 rounded-lg text-[8px] font-bold shadow-lg flex items-center gap-1">
                                        <FaUserCheck /> ME
                                    </div>
                                )}
                                {isEditing === vendor.id ? (
                                    <div className="space-y-2">
                                        <Input label="Name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
                                        <Input label="Phone" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
                                        <div className="flex gap-2 justify-end mt-2">
                                            <Button onClick={() => setIsEditing(null)} variant="secondary" className="text-xs py-1">Cancel</Button>
                                            <Button onClick={handleUpdate} variant="success" className="text-xs py-1">Save</Button>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex justify-between items-start mb-4">
                                            <div>
                                                <h4 className="font-bold text-[var(--foreground)]">{vendor.name}</h4>
                                                <p className="text-xs text-slate-500">{vendor.phone}</p>
                                            </div>
                                            <div className="flex gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button
                                                    onClick={() => handleSetMe(vendor.id!)}
                                                    className={`p-1.5 rounded-lg text-[10px] shadow-sm transition cursor-pointer ${vendor.isMe ? "bg-indigo-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-indigo-50 hover:text-indigo-500"}`}
                                                    title={vendor.isMe ? "Currently set as Me" : "Set as Me"}
                                                >
                                                    <FaUserCheck />
                                                </button>
                                                <button onClick={() => { setIsEditing(vendor.id!); setEditForm(vendor); }} className="icon-edit"><FaPen className="text-[12px]" /></button>
                                                <button onClick={() => handleDeleteClick(vendor.id!, vendor.name)} className="icon-delete"><FaTrash className="text-[12px]" /></button>
                                            </div>
                                        </div>

                                        <div className=" p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                                            <div className="flex items-center justify-between mb-2">
                                                <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                                                    <FaMoneyBillWave className="text-emerald-500" /> Pending Dues
                                                </div>
                                                <span className={`text-sm font-bold ${totalDues > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                                                    Rs. {totalDues}
                                                </span>
                                            </div>
                                            <Button
                                                onClick={() => setViewingDues(viewingDues === vendor.name ? null : vendor.name)}
                                                variant="outline"
                                                className="w-full py-1 text-[10px]"
                                            >
                                                {viewingDues === vendor.name ? "Hide Details" : "Manage Dues"}
                                            </Button>
                                        </div>

                                        {viewingDues === vendor.name && (
                                            <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-4 animate-in fade-in duration-300">
                                                <h5 className="text-[10px] font-bold text-slate-400 uppercase">Unpaid Sales</h5>
                                                {unpaidSales.length === 0 ? (
                                                    <p className="text-[10px] text-slate-400 italic">No unpaid sales.</p>
                                                ) : (
                                                    unpaidSales.map(sale => (
                                                        <div key={sale.id} className="flex items-center justify-between p-2 bg-[var(--card)] border border-[var(--border)] rounded-lg">
                                                            <div>
                                                                <div className="text-[10px] font-bold text-[var(--foreground)]">{sale.client.name}</div>
                                                                <div className="text-[9px] text-slate-500">Rs. {sale.finance.totalCost}</div>
                                                            </div>
                                                            <button
                                                                onClick={() => handleMarkPaid(sale.id!)}
                                                                className="btn-save p-1 px-2 text-[9px]"
                                                            >
                                                                <FaCheck /> Mark Paid
                                                            </button>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        )}
                                    </>
                                )}
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <Card className="overflow-hidden p-0">
                    <div className="overflow-x-auto max-w-[85vw] sm:max-w-full mx-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800/50 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                                    <th className="px-6 py-4">#</th>
                                    <th className="px-6 py-4">Status</th>
                                    <th className="px-6 py-4">Vendor Name</th>
                                    <th className="px-6 py-4">Phone</th>
                                    <th className="px-6 py-4">Pending Dues</th>
                                    <th className="px-6 py-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border)]">
                                {vendors.map((vendor, idx) => {
                                    const unpaidSales = vendorSales[vendor.name.toUpperCase()]?.filter(s => s.vendor.status !== "Paid") || [];
                                    const totalDues = unpaidSales.reduce((acc, s) => acc + s.finance.totalCost, 0);

                                    return (
                                        <tr key={vendor.id} className={`hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors ${vendor.isMe ? "bg-indigo-50/5 dark:bg-indigo-500/5" : ""}`}>
                                            <td className="px-6 py-4 text-slate-400 font-mono text-[10px]">{idx + 1}</td>
                                            <td className="px-6 py-4">
                                                {vendor.isMe ? (
                                                    <span className="bg-indigo-100 text-indigo-600 p-1 px-2 rounded-md text-[8px] font-bold uppercase flex items-center w-fit gap-1">
                                                        <FaUserCheck /> Me
                                                    </span>
                                                ) : (
                                                    <span className="bg-slate-100 text-slate-600 p-1 px-2 rounded-md text-[8px] font-bold uppercase flex items-center w-fit gap-1">
                                                        <FaUserSlash className="opacity-50" /> Regular
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 font-bold text-sm">
                                                {isEditing === vendor.id ? (
                                                    <div onClick={(e) => e.stopPropagation()}>
                                                        <Input
                                                            value={editForm.name}
                                                            onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                                                            className="h-8 text-sm"
                                                            placeholder="Vendor Name"
                                                        />
                                                    </div>
                                                ) : vendor.name}
                                            </td>
                                            <td className="px-6 py-4 text-xs text-slate-500 font-mono">
                                                {isEditing === vendor.id ? (
                                                    <div onClick={(e) => e.stopPropagation()}>
                                                        <Input
                                                            value={editForm.phone}
                                                            onChange={(e) => setEditForm(prev => ({ ...prev, phone: e.target.value }))}
                                                            className="h-8 text-xs font-mono"
                                                            placeholder="Phone"
                                                        />
                                                    </div>
                                                ) : vendor.phone}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`text-sm font-bold ${totalDues > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                                                    Rs. {totalDues}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex gap-3 justify-end">
                                                    {isEditing === vendor.id ? (
                                                        <>
                                                            <button
                                                                onClick={handleUpdate}
                                                                className="icon-save"
                                                                title="Save Changes"
                                                            >
                                                                <FaCheck className="text-[18px]"/>
                                                            </button>
                                                            <button
                                                                onClick={() => { setIsEditing(null); setEditForm({ name: "", phone: "" }); }}
                                                                className="icon-delete"
                                                                title="Cancel"
                                                            >
                                                                <FaXmark className="text-[18px]"/>
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <>
                                                            {totalDues > 0 && (
                                                                <button
                                                                    onClick={async () => {
                                                                        const ok = await confirm({
                                                                            title: "Clear All Dues?",
                                                                            message: `Mark all ${unpaidSales.length} pending sales as Paid for ${vendor.name}?`,
                                                                            confirmText: "Yes, Clear Dues"
                                                                        });
                                                                        if (ok) {
                                                                            try {
                                                                                const batch = writeBatch(db);
                                                                                unpaidSales.forEach(s => {
                                                                                    const ref = doc(db, "sales", s.id!);
                                                                                    batch.update(ref, { "vendor.status": "Paid" });
                                                                                });
                                                                                await batch.commit();
                                                                                showToast("All dues cleared", "success");
                                                                            } catch (e) {
                                                                                showToast("Error clearing dues", "error");
                                                                            }
                                                                        }
                                                                    }}
                                                                    className="icon-save"
                                                                    title="Mark All Dues as Clear"
                                                                >
                                                                    <FaCheck />
                                                                </button>
                                                            )}
                                                            <button
                                                                onClick={() => handleSetMe(vendor.id!)}
                                                                className={`icon-check ${vendor.isMe ? "text-indigo-500 bg-indigo-50 font-bold" : "text-slate-400 hover:text-indigo-500"}`}
                                                                title="Set as Me"
                                                            >
                                                                <FaUserCheck />
                                                            </button>
                                                            <button
                                                                onClick={() => { setIsEditing(vendor.id!); setEditForm(vendor); }}
                                                                className="icon-edit"
                                                                title="Edit Vendor"
                                                            >
                                                                <FaPen />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeleteClick(vendor.id!, vendor.name)}
                                                                className="icon-delete"
                                                                title="Delete Vendor"
                                                            >
                                                                <FaTrash />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

        </div>
    );
}
