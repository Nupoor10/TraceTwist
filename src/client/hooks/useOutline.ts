import { useState, useCallback } from 'react';
import type { SubmitOutlineRequest, SubmitOutlineResponse } from '../../shared/api';

export const useOutline = () => {
  const [isOutlineSubmitting, setIsOutlineSubmitting] = useState(false);
  const [postUrl, setPostUrl] = useState<string | null>(null); // New state

  const submitOutline = useCallback(async (canvasData: string) => {
    setIsOutlineSubmitting(true);
    try {
      const res = await fetch('/api/submit-outline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ canvasData } as SubmitOutlineRequest),
      });
     
      const data: SubmitOutlineResponse = await res.json();
      setIsOutlineSubmitting(false);
     
      if (data.success && data.postUrl) {
        setPostUrl(data.postUrl); // Save the URL
      }
     
      return data;
    } catch (err) {
      console.error('Submission failed', err);
      setIsOutlineSubmitting(false);
      return { success: false, message: 'Network error occurred.' };
    }
  }, []);

  return { submitOutline, isOutlineSubmitting, postUrl };
};