export interface Client {
    name: string;
    phone: string;
    status: "Clear" | "Pending" | "Partial";
    email?: string;
}

export interface Vendor {
    id?: string;
    name: string;
    phone: string;
    status: "Paid" | "Unpaid" | "Credit";
    email?: string;
    isMe?: boolean;
}

export interface ToolItem {
    name: string;
    type: "Shared" | "Private";
    plan?: string;
    pDate: string; // YYYY-MM-DD
    eDate: string; // YYYY-MM-DD
    email?: string;
    pass?: string;
    profileName?: string;
    profilePin?: string;
    sell: number;
    cost: number;
    remindersSent?: number;
}

export interface InventoryItem {
    id?: string;
    name: string;
    type: "Shared" | "Private";
    plan?: string; // e.g. "Pro", "Premium" default text
    cost: number;
    sell: number;
}

export interface Finance {
    totalSell: number;
    totalCost: number;
    totalProfit: number;
    pendingAmount: number;
}

export interface Sale {
    id?: string;
    client: Client;
    vendor: Vendor;
    items: ToolItem[];
    finance: Finance;
    instructions: string;
    createdAt: number; // timestamp
}
