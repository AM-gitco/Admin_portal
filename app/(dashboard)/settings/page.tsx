"use client";

import { useState, useEffect } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, auth, storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { sendPasswordResetEmail } from "firebase/auth";
import Link from "next/link";
import { FaFloppyDisk, FaKey, FaUpload, FaTrash, FaLink, FaCircleInfo, FaGear, FaArrowRight, FaFileCsv, FaMessage } from "react-icons/fa6";
import { useAuth } from "@/context/AuthContext";
import { Card, Button, Input } from "@/components/ui/Shared";
import { useTheme } from "next-themes";
import { useToast } from "@/context/ToastContext";
import clsx from "clsx";

export default function SettingsPage() {
    const { user } = useAuth();
    const { theme, setTheme, resolvedTheme } = useTheme();
    const { showToast, confirm } = useToast();
    const [settings, setSettings] = useState({
        companyName: "",
        slogan: "",
        logoUrl: "",
        companyPhone: "",
        accountNumber: "",
        iban: "",
        bankName: "",
        accountHolder: "",
        exportPreferences: {
            "Activation Date": true,
            "Client": true,
            "Number": true,
            "Tool Name": true,
            "Duration": true,
            "Expiry Date": true,

            "Type": true,
            "Plan": true,
            "Email": true,
            "Password": true,
            "Profile Name": true,
            "Profile PIN": true,
            "Vendor": true,
            "Cost": true,
            "Sale": true,
            "Profit": true
        } as Record<string, boolean>
    });
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        const load = async () => {
            const snap = await getDoc(doc(db, "settings", "global"));
            if (snap.exists()) {
                const data = snap.data();
                setSettings(prev => ({
                    ...prev,
                    companyName: data.companyName || "",
                    slogan: data.slogan || "",
                    logoUrl: data.logoUrl || "",
                    companyPhone: data.companyPhone || "",
                    accountNumber: data.accountNumber || "",
                    iban: data.iban || "",
                    bankName: data.bankName || "",
                    accountHolder: data.accountHolder || "",
                    // Merge saved prefs with defaults to ensure new keys (like Plan) appear
                    exportPreferences: { ...prev.exportPreferences, ...data.exportPreferences },
                }));
            }
        };
        load();
    }, []);

    const handleSave = async () => {
        setLoading(true);
        try {
            await setDoc(doc(db, "settings", "global"), settings, { merge: true });
            showToast("Settings saved successfully!", "success");
        } catch (e: any) {
            showToast("Error: " + e.message, "error");
        }
        setLoading(false);
    };

    const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        try {
            // Delete old logo if exists and it was a storage upload
            if (settings.logoUrl && settings.logoUrl.includes("firebasestorage")) {
                try {
                    const oldRef = ref(storage, settings.logoUrl);
                    await deleteObject(oldRef);
                } catch (err) {
                    console.error("Old logo delete failed", err);
                }
            }

            const storageRef = ref(storage, `logos/${Date.now()}_${file.name}`);
            const uploadTask = uploadBytesResumable(storageRef, file);

            uploadTask.on('state_changed',
                null,
                (error) => { showToast("Upload failed: " + error.message, "error"); setUploading(false); },
                async () => {
                    const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                    setSettings({ ...settings, logoUrl: downloadURL });
                    setUploading(false);
                    showToast("Logo uploaded! Click Save to confirm.", "success");
                }
            );
        } catch (error: any) {
            showToast("Error: " + error.message, "error");
            setUploading(false);
        }
    };

    const handlePasswordReset = async () => {
        if (!user?.email) return;
        const ok = await confirm({
            title: "Reset Password",
            message: `Send password reset email to ${user.email}? You will be logged out to complete this action. \n\n Note: Please check your spam folder if you don't receive the email within a few minutes.`,
            confirmText: "Send Reset Email",
            variant: "warning"
        });
        if (!ok) return;
        try {
            await sendPasswordResetEmail(auth, user.email);
            showToast("Password reset email sent!", "success");
        } catch (e: any) {
            showToast("Error: " + e.message, "error");
        }
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-20">
            <div className="flex justify-between items-center bg-[var(--card)] p-4 rounded-2xl border border-[var(--border)] shadow-sm">
                <div>
                    <h2 className="text-xl font-bold">General Settings</h2>
                    <p className="text-[10px] text-slate-500">Branding and security preferences</p>
                </div>
                <button
                    onClick={handleSave}
                    disabled={loading || uploading}
                    className="btn-save px-6 py-3"
                >
                    <FaFloppyDisk className="mr-2" /> Save Changes
                </button>
            </div>

            <div className="grid lg:grid-cols-2 gap-6 items-start">
                <Card>
                    <h3 className="text-sm font-bold mb-4 flex items-center gap-2">
                        <FaCircleInfo className="text-indigo-500" /> Branding & Finance
                    </h3>
                    <div className="space-y-5">
                        <div className="flex flex-col items-center p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">
                            {settings.logoUrl ? (
                                <div className="space-y-4 flex flex-col items-center">
                                    <div className="relative group">
                                        <img src={settings.logoUrl} alt="Logo" className="w-32 h-32 object-contain rounded-2xl shadow-xl bg-white p-3 border border-[var(--border)]" />
                                        <div className="absolute inset-0 bg-slate-900/40 rounded-2xl opacity-0 group-hover:opacity-100 transition flex items-center justify-center backdrop-blur-[2px]">
                                            <button
                                                onClick={async () => {
                                                    const ok = await confirm({
                                                        title: "Remove Logo",
                                                        message: "Are you sure you want to remove the current logo?",
                                                        confirmText: "Remove Logo",
                                                        variant: "danger"
                                                    });
                                                    if (ok) setSettings({ ...settings, logoUrl: "" });
                                                }}
                                                className="bg-rose-500 text-white p-3 rounded-full shadow-lg hover:scale-110 transition cursor-pointer"
                                                title="Remove Logo"
                                            >
                                                <FaTrash />
                                            </button>
                                        </div>
                                    </div>
                                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Logo Active</p>
                                </div>
                            ) : (
                                <>
                                    <div className="w-24 h-24 flex items-center justify-center bg-slate-100 dark:bg-slate-900 rounded-3xl text-slate-400 mb-6 border border-[var(--border)] shadow-inner">
                                        <FaUpload className="text-2xl opacity-20" />
                                    </div>
                                    <label className="cursor-pointer group">
                                        <span className={clsx(
                                            "flex items-center gap-3 text-[11px] font-black uppercase tracking-[0.15em] p-3.5 px-8 rounded-2xl transition-all shadow-lg active:scale-95",
                                            uploading ? "bg-slate-200 text-slate-400" : "bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/20"
                                        )}>
                                            <FaUpload className={clsx(uploading && "animate-bounce")} /> {uploading ? "Uploading..." : "Select Logo File"}
                                        </span>
                                        <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} disabled={uploading} />
                                    </label>
                                    <p className="text-[9px] text-slate-400 mt-4 text-center">Recommended: PNG or JPG (Min 256x256px)</p>
                                </>
                            )}
                        </div>

                        <div className="space-y-4">
                            <Input
                                label="Manual Logo URL (Alternative)"
                                placeholder="https://example.com/logo.png"
                                value={settings.logoUrl}
                                onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                                icon={FaLink}
                            />
                            <Input
                                label="Company Name"
                                placeholder="Enter company name"
                                value={settings.companyName}
                                onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                            />
                            <Input
                                label="Company Slogan (Optional)"
                                placeholder="Enter company slogan"
                                value={settings.slogan || ""}
                                onChange={(e) => setSettings({ ...settings, slogan: e.target.value })}
                            />
                            <Input
                                label="Company Contact Number"
                                placeholder="e.g. +92 300 0000000"
                                value={settings.companyPhone || ""}
                                onChange={(e) => setSettings({ ...settings, companyPhone: e.target.value })}
                            />
                            <Input
                                label="Transaction Account Details"
                                placeholder="e.g. Bank Account / UPI ID"
                                value={settings.accountNumber}
                                onChange={(e) => setSettings({ ...settings, accountNumber: e.target.value })}
                            />
                            <Input
                                label="Bank Name"
                                placeholder="e.g. State Bank of India"
                                value={settings.bankName || ""}
                                onChange={(e) => setSettings({ ...settings, bankName: e.target.value })}
                            />
                            <Input
                                label="Account Holder Name"
                                placeholder="e.g. John Doe"
                                value={settings.accountHolder || ""}
                                onChange={(e) => setSettings({ ...settings, accountHolder: e.target.value })}
                            />
                            <Input
                                label="IBAN Number"
                                placeholder="e.g. PK36SCBL0000001123456702"
                                value={settings.iban || ""}
                                onChange={(e) => setSettings({ ...settings, iban: e.target.value })}
                            />
                        </div>
                    </div>
                </Card>

                <div className="space-y-6">
                    <Card>
                        <h3 className="text-sm font-bold mb-4 flex items-center gap-2">
                            <FaKey className="text-orange-500" /> Administrative Security
                        </h3>
                        <div className="space-y-4">
                            <Input label="Admin Email" value={user?.email || ""} readOnly disabled className="opacity-70" />
                            <div className="p-4 bg-orange-50 dark:bg-orange-500/5 rounded-2xl border border-orange-100 dark:border-orange-500/20">
                                <p className="text-[10px] text-orange-600 dark:text-orange-400 font-bold uppercase tracking-widest mb-2">Password Management</p>
                                <div className="flex items-center justify-between">
                                    <p className="text-[11px] text-slate-500 max-w-[200px]">Send a recovery email to update your admin password.</p>
                                    <button onClick={handlePasswordReset} className="btn-secondary text-[10px] py-1.5 px-3">
                                        Send Reset Email
                                    </button>
                                </div>
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <h3 className="text-sm font-bold mb-4 flex items-center gap-2">
                            <FaFileCsv className="text-emerald-500" /> Export Preferences
                        </h3>
                        <div className="space-y-4">
                            <div className="p-6 bg-gradient-to-br  rounded-2xl border  shadow-sm">
                                <div className="flex items-center justify-between mb-5">
                                    <p className="text-xs  font-black uppercase tracking-widest">CSV Export Columns</p>
                                    <span className="text-[9px] text-emerald-600 dark:text-emerald-500 bg-emerald-100 dark:bg-emerald-900/30 px-3 py-1 rounded-full font-bold">
                                        {Object.values(settings.exportPreferences).filter(Boolean).length}/{Object.keys(settings.exportPreferences).length} Selected
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-5">
                                    {Object.keys(settings.exportPreferences).map((field) => (
                                        <label key={field} className="flex items-center gap-3 cursor-pointer group  p-3.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all shadow-sm hover:shadow-md active:scale-[0.98]">
                                            <div className="relative inline-flex items-center">
                                                <input
                                                    type="checkbox"
                                                    className="sr-only peer"
                                                    checked={settings.exportPreferences[field]}
                                                    onChange={(e) => {
                                                        setSettings({
                                                            ...settings,
                                                            exportPreferences: {
                                                                ...settings.exportPreferences,
                                                                [field]: e.target.checked
                                                            }
                                                        });
                                                    }}
                                                />
                                                <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-emerald-300 dark:peer-focus:ring-emerald-800 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-emerald-600"></div>
                                            </div>
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-500 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">{field}</span>
                                        </label>
                                    ))}
                                </div>
                                <div className=" p-3 rounded-xl border border-emerald-100 dark:border-emerald-800/20">
                                    <p className="text-[10px] leading-relaxed flex items-start gap-2">
                                        <span className="text-emerald-600 dark:text-emerald-400 text-xs">ℹ️</span>
                                        <span>Customize which columns appear in your CSV export files. Selected fields will be included in the exported data.</span>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <h3 className="text-sm font-bold mb-4 flex items-center gap-2">
                            <FaLink className="text-indigo-500" /> Quick Access
                        </h3>
                        <div className="space-y-3">
                            <Link
                                href="/reminders"
                                className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/10 transition group"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform">
                                        <FaMessage className="text-xs" />
                                    </div>
                                    <div>
                                        <div className="font-bold text-xs text-[var(--foreground)]">Message Templates</div>
                                        <div className="text-[10px] text-slate-500">Manage WhatsApp reminder templates</div>
                                    </div>
                                </div>
                                <FaArrowRight className="text-xs text-slate-300 group-hover:text-indigo-500 transition-colors translate-x-0 group-hover:translate-x-1" />
                            </Link>
                        </div>
                    </Card>

                </div>
            </div>

            <Card>
                <h3 className="text-sm font-bold mb-4 flex items-center gap-2">
                    <FaGear className="text-slate-500" /> System Preferences
                </h3>
                <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/10 transition cursor-default">
                        <div>
                            <div className="font-bold text-xs text-[var(--foreground)]">Theme Preference</div>
                            <div className="text-[10px] text-slate-500">Switch system appearance</div>
                        </div>
                        <button onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} className="btn-secondary text-[10px] py-1.5 px-3">
                            {resolvedTheme === "dark" ? "Light Mode" : "Dark Mode"}
                        </button>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/10 transition border-t border-[var(--border)] cursor-default">
                        <div>
                            <div className="font-bold text-xs text-rose-600">Flush Cache</div>
                            <div className="text-[10px] text-slate-500">Clear local session data</div>
                        </div>
                        <button className="btn-delete text-[10px] py-1.5 px-3" onClick={async () => {
                            const ok = await confirm({
                                title: "Clear Cache",
                                message: "This will clear all local settings and reload the app. Any unsaved data will be lost.",
                                confirmText: "Reset Now",
                                variant: "danger"
                            });
                            if (ok) {
                                localStorage.clear();
                                window.location.reload();
                            }
                        }}>Reset Now</button>
                    </div>
                </div>
            </Card>
        </div>
    );
}
