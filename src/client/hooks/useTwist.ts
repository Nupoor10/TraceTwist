import { useState, useCallback } from 'react';
import type { SubmitTwistResponse } from '../../shared/api';

export const useTwist = () => {
  const [isTwistSubmitting, setIsTwistSubmitting] = useState(false);

  const submitTwist = useCallback(async (canvasData: { json: string, image: string }, outlineId: string) => {
    setIsTwistSubmitting(true);
    try {
      const response = await fetch('/api/submit-twist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Ensure both canvasData and outlineId are sent in the body
        body: JSON.stringify({ canvasData, outlineId }),
      });
     
      const data: SubmitTwistResponse = await response.json();
      setIsTwistSubmitting(false);
      return data;
     
    } catch (error) {
      console.error('Twist submission failed', error);
      setIsTwistSubmitting(false);
      return { success: false, message: "Network error occurred." };
    }
  }, []);

  return { submitTwist, isTwistSubmitting };
};