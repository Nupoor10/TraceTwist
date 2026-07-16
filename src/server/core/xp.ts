import { RedisClient, RedditAPIClient } from '@devvit/public-api';

const LEVEL_TIERS = [
  { maxLevel: 5, title: 'Doodler' },
  { maxLevel: 15, title: 'Vector Voyager' },
  { maxLevel: 30, title: 'Master Twister' },
  { maxLevel: Infinity, title: 'Canvas Overlord' }
];

const getTodayString = () => new Date().toISOString().split('T')[0];
const getYesterdayString = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().split('T')[0];
};

export const getWeeklyKey = () => {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const diff = now.getTime() - start.getTime() + (start.getTimezoneOffset() - now.getTimezoneOffset()) * 60000;
  const oneDay = 1000 * 60 * 60 * 24;
  const day = start.getDay();
  const week = Math.floor((diff / oneDay + day) / 7);
  return `leaderboard:weekly:${now.getFullYear()}-W${week}`;
};

const getLevelFromXP = (xp: number) => Math.floor(xp / 100) + 1;
const getFlairTitleForLevel = (level: number) => {
  for (const tier of LEVEL_TIERS) {
    if (level <= tier.maxLevel) return tier.title;
  }
  return 'Canvas Overlord';
};

// --- NEW STREAK LOGIC ---
export const updateAndGetStreak = async (username: string, redis: RedisClient, isActiveAction: boolean = false) => {
  const dateKey = `user:${username}:last_active_date`;
  const streakKey = `user:${username}:streak`;

  const today = getTodayString();
  const yesterday = getYesterdayString();

  const lastActive = await redis.get(dateKey);
  let currentStreak = parseInt(await redis.get(streakKey) || '0', 10);

  if (isActiveAction) {
    if (lastActive === today) {
      // Already active today; streak stays the same
    } else if (lastActive === yesterday) {
      // Consecutive day! Increment
      currentStreak += 1;
      await redis.set(dateKey, today);
      await redis.set(streakKey, currentStreak.toString());
    } else {
      // Streak broken (or first time playing)
      currentStreak = 1;
      await redis.set(dateKey, today);
      await redis.set(streakKey, currentStreak.toString());
    }
  } else {
    // Just checking the score for the UI. If they missed yesterday, it is broken.
    if (lastActive !== today && lastActive !== yesterday) {
      currentStreak = 0;
    }
  }
  return currentStreak;
};

// Map streak count to multiplier
const getStreakMultiplier = (streak: number) => {
  if (streak <= 1) return 1.0;
  if (streak === 2) return 1.1;
  if (streak === 3) return 1.2;
  if (streak === 4) return 1.3;
  return 1.5; // Max multiplier for 5+ days
};

// --- UPDATED XP REWARD LOGIC ---
export const awardXP = async (
  username: string,
  baseAmount: number,
  redis: RedisClient,
  reddit: RedditAPIClient,
  subredditName: string,
  isActiveAction: boolean = false // Added flag
) => {
  if (!username || username === 'anonymous') return;

  // 1. Calculate Multiplier
  const streak = await updateAndGetStreak(username, redis, isActiveAction);
  const multiplier = getStreakMultiplier(streak);
  const finalAmount = Math.round(baseAmount * multiplier); // Apply Multiplier!

  const xpKey = `user:${username}:xp`;
  const flairKey = `user:${username}:flair`;

  // 2. Add Multiplied XP
  const newXP = await redis.incrBy(xpKey, finalAmount);
 
  // 3. Update Weekly Competitive Leaderboard
  const weeklyKey = getWeeklyKey();
  await redis.zIncrBy(weeklyKey, username, finalAmount);
 
  // 4. Calculate new level
  const newLevel = getLevelFromXP(newXP);
  const newFlairTitle = `Lvl ${newLevel} | ${getFlairTitleForLevel(newLevel)}`;

  // 5. Update Reddit Flair if needed
  const currentFlairTitle = await redis.get(flairKey);
  if (currentFlairTitle !== newFlairTitle) {
    await redis.set(flairKey, newFlairTitle);
    try {
      await reddit.setSubredditUserFlair({ subredditName, username, text: newFlairTitle });
    } catch (error) {
      console.error(`Failed to set flair for ${username}:`, error);
    }
  }
};

// --- UPDATED ACTION HANDLERS ---
export const handleOutlineSubmitted = async (username: string, redis: RedisClient, reddit: RedditAPIClient, subredditName: string) => {
  const date = getTodayString();
  const countKey = `user:${username}:daily_outlines:${date}`;
 
  const count = await redis.incrBy(countKey, 1);
  await redis.expire(countKey, 86400);

  if (count <= 2) {
    // True = Counts as a Daily Active Action to progress streak
    await awardXP(username, 20, redis, reddit, subredditName, true);
  }
};

export const handleTwistSubmitted = async (username: string, outlineAuthor: string, outlineId: string, redis: RedisClient, reddit: RedditAPIClient, subredditName: string) => {
  const date = getTodayString();
  const twistCountKey = `user:${username}:daily_twists:${date}`;
 
  const twistsToday = await redis.incrBy(twistCountKey, 1);
  await redis.expire(twistCountKey, 86400);

  if (twistsToday === 1) {
    await awardXP(username, 50, redis, reddit, subredditName, true);
  } else if (twistsToday <= 6) {
    await awardXP(username, 10, redis, reddit, subredditName, true);
  }

  if (outlineAuthor && outlineAuthor !== 'anonymous') {
    await redis.zIncrBy('leaderboard:hall_of_fame', outlineAuthor, 1);
    const authorXPKey = `outline:${outlineId}:played_xp`;
    const currentAuthorXP = Number(await redis.get(authorXPKey) || 0);
   
    if (currentAuthorXP < 150) {
      const xpToAward = Math.min(3, 150 - currentAuthorXP);
      await redis.incrBy(authorXPKey, xpToAward);
      // False = Getting passive XP from someone playing your outline doesn't advance your active streak
      await awardXP(outlineAuthor, xpToAward, redis, reddit, subredditName, false);
    }
  }
};

export const handleUpvote = async (voter: string, twistAuthor: string, redis: RedisClient, reddit: RedditAPIClient, subredditName: string) => {
  await awardXP(twistAuthor, 5, redis, reddit, subredditName, false);

  if (voter && voter !== 'anonymous') {
    const date = getTodayString();
    const voteCountKey = `user:${voter}:daily_votes:${date}`;
   
    const votesToday = await redis.incrBy(voteCountKey, 1);
    await redis.expire(voteCountKey, 86400);

    if (votesToday === 5) {
      await awardXP(voter, 15, redis, reddit, subredditName, false);
    }
  }
};
