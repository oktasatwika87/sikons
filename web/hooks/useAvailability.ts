"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useApiFetch } from "@/hooks/useApiFetch";
import { useAuth } from "@/lib/auth/AuthContext";
import { ApiError } from "@/lib/api/errors";
import type {
  AvailabilityRule,
  AvailabilityException,
  CreateRuleRequest,
  UpdateRuleRequest,
  CreateExceptionRequest,
  RuleWithSlots,
  ExceptionWithSlots,
  SlotReconcileSummary,
} from "@/lib/api/types";

function invalidateLecturerSlots(queryClient: ReturnType<typeof useQueryClient>, userId?: string) {
  if (userId) {
    queryClient.invalidateQueries({ queryKey: ["lecturer", userId, "slots"] });
  }
}

function invalidateAvailability(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["availability-rules"] });
  queryClient.invalidateQueries({ queryKey: ["availability-exceptions"] });
  // Perubahan jadwal bisa ikut membatalkan konsultasi.
  queryClient.invalidateQueries({ queryKey: ["bookings"] });
}

// ------------------------------------------------------------------ Rule mutations

export function useCreateAvailabilityRule() {
  const fetchWithRetry = useApiFetch();
  const queryClient = useQueryClient();
  const { auth } = useAuth();

  return useMutation<RuleWithSlots, ApiError, CreateRuleRequest>({
    mutationFn: (body) =>
      fetchWithRetry<RuleWithSlots>("/availability-rules", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      invalidateAvailability(queryClient);
      invalidateLecturerSlots(queryClient, auth.user?.id);
    },
  });
}

export function useUpdateAvailabilityRule() {
  const fetchWithRetry = useApiFetch();
  const queryClient = useQueryClient();
  const { auth } = useAuth();

  return useMutation<
    { slots: SlotReconcileSummary },
    ApiError,
    { id: string; body: UpdateRuleRequest }
  >({
    mutationFn: ({ id, body }) =>
      fetchWithRetry<{ slots: SlotReconcileSummary }>(
        `/availability-rules/${id}`,
        { method: "PATCH", body: JSON.stringify(body) }
      ),
    onSuccess: () => {
      invalidateAvailability(queryClient);
      invalidateLecturerSlots(queryClient, auth.user?.id);
    },
  });
}

export function useDeleteAvailabilityRule() {
  const fetchWithRetry = useApiFetch();
  const queryClient = useQueryClient();
  const { auth } = useAuth();

  return useMutation<{ slots: SlotReconcileSummary }, ApiError, string>({
    mutationFn: (id) =>
      fetchWithRetry<{ slots: SlotReconcileSummary }>(
        `/availability-rules/${id}`,
        { method: "DELETE" }
      ),
    onSuccess: () => {
      invalidateAvailability(queryClient);
      invalidateLecturerSlots(queryClient, auth.user?.id);
    },
  });
}

// ------------------------------------------------------------------ Exception mutations

export function useCreateAvailabilityException() {
  const fetchWithRetry = useApiFetch();
  const queryClient = useQueryClient();
  const { auth } = useAuth();

  return useMutation<ExceptionWithSlots, ApiError, CreateExceptionRequest>({
    mutationFn: (body) =>
      fetchWithRetry<ExceptionWithSlots>("/availability-exceptions", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      invalidateAvailability(queryClient);
      invalidateLecturerSlots(queryClient, auth.user?.id);
    },
  });
}

export function useDeleteAvailabilityException() {
  const fetchWithRetry = useApiFetch();
  const queryClient = useQueryClient();
  const { auth } = useAuth();

  return useMutation<{ slots: SlotReconcileSummary }, ApiError, string>({
    mutationFn: (id) =>
      fetchWithRetry<{ slots: SlotReconcileSummary }>(
        `/availability-exceptions/${id}`,
        { method: "DELETE" }
      ),
    onSuccess: () => {
      invalidateAvailability(queryClient);
      invalidateLecturerSlots(queryClient, auth.user?.id);
    },
  });
}

// ------------------------------------------------------------------ Query hooks

export function useAvailabilityRules() {
  const fetchWithRetry = useApiFetch();

  return useQuery<AvailabilityRule[]>({
    queryKey: ["availability-rules"],
    // Backend membungkus daftar: { "rules": [...] }, bukan array polos.
    queryFn: async () => {
      const data = await fetchWithRetry<{ rules: AvailabilityRule[] | null }>(
        "/availability-rules"
      );
      return data.rules ?? [];
    },
    placeholderData: keepPreviousData,
  });
}

export function useAvailabilityExceptions(from: string, to: string) {
  const fetchWithRetry = useApiFetch();

  return useQuery<AvailabilityException[]>({
    queryKey: ["availability-exceptions", { from, to }],
    // Sama: { "exceptions": [...] }. Backend lama bisa membalas null saat kosong.
    queryFn: async () => {
      const data = await fetchWithRetry<{
        exceptions: AvailabilityException[] | null;
      }>(`/availability-exceptions?from=${from}&to=${to}`);
      return data.exceptions ?? [];
    },
    placeholderData: keepPreviousData,
    enabled: !!from && !!to,
  });
}
