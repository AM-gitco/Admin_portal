"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { collection, query, onSnapshot, addDoc, updateDoc, deleteDoc, doc, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Vendor } from "@/types";

interface VendorContextType {
    vendors: Vendor[];
    loading: boolean;
    addVendor: (vendor: Omit<Vendor, "id">) => Promise<void>;
    updateVendor: (id: string, vendor: Partial<Vendor>) => Promise<void>;
    deleteVendor: (id: string) => Promise<void>;
    getVendorByPhone: (phone: string) => Vendor | undefined;
}

const VendorContext = createContext<VendorContextType>({
    vendors: [],
    loading: true,
    addVendor: async () => { },
    updateVendor: async () => { },
    deleteVendor: async () => { },
    getVendorByPhone: () => undefined,
});

export const useVendors = () => useContext(VendorContext);

export const VendorProvider = ({ children }: { children: React.ReactNode }) => {
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const q = query(collection(db, "vendors"));
        const unsubscribe = onSnapshot(q, (snap) => {
            const data = snap.docs.map(d => ({
                id: d.id,
                ...d.data()
            })) as any[];
            setVendors(data as Vendor[]);
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const addVendor = async (vendor: Omit<Vendor, "id">) => {
        await addDoc(collection(db, "vendors"), vendor);
    };

    const updateVendor = async (id: string, vendor: Partial<Vendor>) => {
        await updateDoc(doc(db, "vendors", id), vendor);
    };

    const deleteVendor = async (id: string) => {
        await deleteDoc(doc(db, "vendors", id));
    };

    const getVendorByPhone = (phone: string) => {
        return vendors.find(v => v.phone === phone);
    };

    return (
        <VendorContext.Provider value={{ vendors, loading, addVendor, updateVendor, deleteVendor, getVendorByPhone }}>
            {children}
        </VendorContext.Provider>
    );
};
