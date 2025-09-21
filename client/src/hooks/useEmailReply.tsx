import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

export function useEmailContent(emailId: string, enabled: boolean = true) {
  return useQuery({
    queryKey: ['/api/emails', emailId, 'content'],
    enabled,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useSendReply() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ emailId, replyText }: { emailId: string; replyText: string }) => {
      const response = await apiRequest('POST', `/api/emails/${emailId}/reply`, { replyText });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/emails'] });
    },
  });
}