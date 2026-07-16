import { useState, useEffect } from 'react';
import type { AppInitResponse } from '../../shared/api';

export const useInit = () => {
  const [state, setState] = useState<{
    loading: boolean;
    data: AppInitResponse | null;
    error: string | null;
  }>({
    loading: true,
    data: null,
    error: null,
  });

  useEffect(() => {
    const fetchInit = async () => {
      try {
        const res = await fetch('/api/init');
        if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
        
        const data: AppInitResponse = await res.json();
        
        setState({
          loading: false,
          data,
          error: null,
        });
      } catch (err) {
        console.error('Failed to initialize post data:', err);
        setState({
          loading: false,
          data: null,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    };

    void fetchInit();
  }, []);

  return state;
};