import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import type { Email } from '@shared/schema';

export interface EmailFilters {
  search?: string;
  sender?: string;
  status?: string;
}

export function useGmailEmails(filters?: EmailFilters) {
  const queryParams = new URLSearchParams();
  if (filters?.search) queryParams.append('search', filters.search);
  if (filters?.sender) queryParams.append('sender', filters.sender);
  if (filters?.status) queryParams.append('status', filters.status);
  
  const queryString = queryParams.toString();
  const endpoint = queryString ? `/api/emails?${queryString}` : '/api/emails';
  
  return useQuery<Email[]>({
    queryKey: ['/api/emails', filters],
    queryFn: async () => {
      const response = await fetch(endpoint);
      if (!response.ok) throw new Error('Failed to fetch emails');
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useRefreshEmails() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/emails/refresh');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/emails'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
    },
  });
}

export function useDeleteEmail() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (emailId: string) => {
      const response = await apiRequest('POST', `/api/emails/${emailId}/delete`);
      if (response.status === 403) {
        const errorData = await response.json();
        if (errorData.isLimitReached) {
          // Rediriger vers la page d'abonnement
          window.location.href = '/subscribe';
          throw new Error('Limite d\'emails atteinte');
        }
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/emails'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/check-limit'] });
    },
  });
}

export function useKeepEmail() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (emailId: string) => {
      const response = await apiRequest('POST', `/api/emails/${emailId}/keep`);
      if (response.status === 403) {
        const errorData = await response.json();
        if (errorData.isLimitReached) {
          // Rediriger vers la page d'abonnement
          window.location.href = '/subscribe';
          throw new Error('Limite d\'emails atteinte');
        }
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/emails'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/check-limit'] });
    },
  });
}

export function useEmailStats() {
  return useQuery<{
    total: number;
    unread: number;
    processed: number;
    deleted: number;
    pending: number;
  }>({
    queryKey: ['/api/stats'],
    staleTime: 1 * 60 * 1000, // 1 minute
  });
}
