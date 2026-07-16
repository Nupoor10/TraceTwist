export type SubmitOutlineRequest = {
  canvasData: string; 
};

export type SubmitOutlineResponse = {
  success: boolean;
  message: string;
  outlineId?: string;
  postUrl?: string; 
};

export type AppInitResponse = {
  type: 'init';
  postId: string;
  username: string;
  hasOutline: boolean;
  outlineId: string | null;
  outlineAuthor: string | null;
  outlineData: string | null;
  userXp: number;
  userLevel: number;
  userStreak: number; // Add this line
};

export type SubmitTwistRequest = {
  canvasData: object;
  outlineId: string;
};

export type SubmitTwistResponse = {
  success: boolean;
  message: string;
};

export type TwistItem = {
  id: string;
  author: string;
  data: string; // Keep JSON for the full-screen modal or future editing
  commentUrl: string;
  imageUrl: string; // ADD THIS
  upvotes: number;
};

export type GetGalleryResponse = {
  success: boolean;
  twists: TwistItem[];
  message?: string;
};

export type UpvoteRequest = {
  twistId: string;
};

export type UpvoteResponse = {
  success: boolean;
  newUpvotes: number;
  message?: string;
};

export type LeaderboardEntry = {
  username: string;
  score: number; // Represents XP for weekly, and "Twists received" for Hall of Fame
};

export type LeaderboardResponse = {
  success: boolean;
  weekly: LeaderboardEntry[];
  hallOfFame: LeaderboardEntry[];
  message?: string;
};