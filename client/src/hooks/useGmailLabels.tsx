import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

export interface GmailLabel {
  id: string;
  name: string;
  type: string;
  color?: {
    backgroundColor?: string;
    textColor?: string;
  };
}

export function useGmailLabels() {
  return useQuery<GmailLabel[]>({
    queryKey: ['/api/labels'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useCreateLabel() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ name, color }: { name: string; color?: string }) => {
      const response = await apiRequest('POST', '/api/labels', { name, color });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/labels'] });
    },
  });
}

export function useAddLabelToEmail() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ emailId, labelId }: { emailId: string; labelId: string }) => {
      const response = await apiRequest('POST', `/api/emails/${emailId}/labels/${labelId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/emails'] });
      queryClient.invalidateQueries({ queryKey: ['/api/labels'] });
    },
  });
}

export function useRemoveLabelFromEmail() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ emailId, labelId }: { emailId: string; labelId: string }) => {
      const response = await apiRequest('DELETE', `/api/emails/${emailId}/labels/${labelId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/emails'] });
      queryClient.invalidateQueries({ queryKey: ['/api/labels'] });
    },
  });
}