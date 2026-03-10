import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Student } from "../backend.d";
import type { PaymentMode } from "../backend.d";

// Hardcoded sample plans
export interface LocalPlan {
  id: bigint;
  name: string;
  fee: bigint;
  category?: string;
}

export const SAMPLE_PLANS: LocalPlan[] = [
  {
    id: 7n,
    name: "Male | 1 Time/Day - 30 Days + Meal Plan",
    fee: 1300n,
    category: "Meal Plan",
  },
  {
    id: 8n,
    name: "Male | 2 Time/Day - 30 Days + Meal Plan",
    fee: 2450n,
    category: "Meal Plan",
  },
  {
    id: 9n,
    name: "Female | 2 Time/Day - 30 Days + Meal Plan",
    fee: 2100n,
    category: "Meal Plan",
  },
  {
    id: 10n,
    name: "Female | 1 Time/Day - 30 Days + Meal Plan",
    fee: 1050n,
    category: "Meal Plan",
  },
  {
    id: 11n,
    name: "Male | 2 Time/Day - 15 Days + Meal Plan",
    fee: 1300n,
    category: "Meal Plan",
  },
  {
    id: 12n,
    name: "Female | 2 Time/Day - 15 Days + Meal Plan",
    fee: 1050n,
    category: "Meal Plan",
  },
];

// Local student store (localStorage)
const STUDENTS_KEY = "tuition_billing_students";

export interface LocalStudent {
  id: string;
  name: string;
  phone: string;
  email: string;
}

const DEFAULT_STUDENTS: LocalStudent[] = [
  {
    id: "CUST-1",
    name: "Test",
    phone: "8412918055",
    email: "cust1@happyfoods.com",
  },
  {
    id: "CUST-2",
    name: "Test",
    phone: "8055665692",
    email: "cust2@happyfoods.com",
  },
  {
    id: "SAMPLE-3",
    name: "Aarav Sharma",
    phone: "9876543210",
    email: "aarav.sharma@gmail.com",
  },
  {
    id: "SAMPLE-4",
    name: "Priya Patel",
    phone: "9123456789",
    email: "priya.patel@gmail.com",
  },
  {
    id: "SAMPLE-5",
    name: "Rohan Mehta",
    phone: "8899776655",
    email: "rohan.mehta@yahoo.com",
  },
];

function loadLocalStudents(): LocalStudent[] {
  try {
    const raw = localStorage.getItem(STUDENTS_KEY);
    if (!raw) return DEFAULT_STUDENTS;
    const parsed = JSON.parse(raw) as LocalStudent[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_STUDENTS;
    // Merge: ensure defaults are always present
    const merged = [...parsed];
    for (const def of DEFAULT_STUDENTS) {
      if (!merged.find((s) => s.id === def.id)) merged.push(def);
    }
    return merged;
  } catch {
    return DEFAULT_STUDENTS;
  }
}

function saveLocalStudents(students: LocalStudent[]) {
  localStorage.setItem(STUDENTS_KEY, JSON.stringify(students));
}

// Persist defaults on load
saveLocalStudents(loadLocalStudents());

function toStudent(s: LocalStudent): Student {
  const numId =
    Math.abs(s.id.split("").reduce((acc, c) => acc * 31 + c.charCodeAt(0), 0)) %
    1_000_000;
  return { id: BigInt(numId), name: s.name, phone: s.phone, email: s.email };
}

export function useSearchStudents(query: string) {
  return useQuery<Student[]>({
    queryKey: ["search", query],
    queryFn: () => {
      if (!query.trim()) return [];
      const q = query.trim().toLowerCase();
      return loadLocalStudents()
        .filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.phone.includes(q) ||
            s.email.toLowerCase().includes(q) ||
            s.id.toLowerCase().includes(q),
        )
        .map(toStudent);
    },
    enabled: query.trim().length > 0,
  });
}

export function useAddStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      name: string;
      phone: string;
      email: string;
    }) => {
      const students = loadLocalStudents();
      const id = `CUST-${Date.now()}`;
      const newStudent: LocalStudent = { id, ...params };
      saveLocalStudents([...students, newStudent]);
      return toStudent(newStudent);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["search"] });
    },
  });
}

// Local payment record
export interface LocalPayment {
  id: string;
  studentId: bigint;
  studentName: string;
  planId: bigint;
  planName: string;
  planAmount: bigint;
  amountPaid: bigint;
  paymentMode: PaymentMode;
  date: number;
  notes: string;
}

const PAYMENTS_KEY = "tuition_billing_payments";

export function loadLocalPayments(): LocalPayment[] {
  try {
    const raw = localStorage.getItem(PAYMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<{
      id: string;
      studentId: string;
      studentName: string;
      planId: string;
      planName: string;
      planAmount: string;
      amountPaid: string;
      paymentMode: PaymentMode;
      date: number;
      notes: string;
    }>;
    return parsed.map((p) => ({
      ...p,
      studentId: BigInt(p.studentId),
      planId: BigInt(p.planId),
      planAmount: BigInt(p.planAmount),
      amountPaid: BigInt(p.amountPaid),
    }));
  } catch {
    return [];
  }
}

function saveLocalPayments(payments: LocalPayment[]) {
  localStorage.setItem(
    PAYMENTS_KEY,
    JSON.stringify(
      payments.map((p) => ({
        ...p,
        studentId: p.studentId.toString(),
        planId: p.planId.toString(),
        planAmount: p.planAmount.toString(),
        amountPaid: p.amountPaid.toString(),
      })),
    ),
  );
}

export function useLocalPayments() {
  return useQuery<LocalPayment[]>({
    queryKey: ["local-payments"],
    queryFn: () => loadLocalPayments(),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function usePaymentsByStudent(studentId: bigint | null) {
  return useQuery<LocalPayment[]>({
    queryKey: ["local-payments", studentId?.toString()],
    queryFn: () => {
      if (studentId === null) return [];
      return loadLocalPayments().filter((p) => p.studentId === studentId);
    },
    enabled: studentId !== null,
  });
}

export function useMakePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      studentId: bigint;
      studentName: string;
      planId: bigint;
      planName: string;
      planAmount: bigint;
      amountPaid: bigint;
      mode: PaymentMode;
      notes: string;
    }) => {
      const existing = loadLocalPayments();
      const newPayment: LocalPayment = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        studentId: params.studentId,
        studentName: params.studentName,
        planId: params.planId,
        planName: params.planName,
        planAmount: params.planAmount,
        amountPaid: params.amountPaid,
        paymentMode: params.mode,
        date: Date.now(),
        notes: params.notes,
      };
      saveLocalPayments([...existing, newPayment]);
      return newPayment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["local-payments"] });
    },
  });
}
