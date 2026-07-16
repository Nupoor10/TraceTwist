import { Hono } from 'hono';
import { context, redis, reddit, media, RichTextBuilder } from '@devvit/web/server';
import { handleOutlineSubmitted, handleTwistSubmitted, handleUpvote, getWeeklyKey, updateAndGetStreak  } from '../core/xp';
import type { SubmitOutlineRequest, SubmitOutlineResponse, SubmitTwistRequest, SubmitTwistResponse, GetGalleryResponse, UpvoteRequest, UpvoteResponse, LeaderboardResponse } from '../../shared/api';


export const api = new Hono();

// ADD THIS AT THE TOP OF YOUR API.TS FILE
const ADMIN_USERNAMES = ["Opposite-Change2211"]; // <--- PUT YOUR REDDIT USERNAME HERE

// Helper to check rate limits
const getTodayString = () => new Date().toISOString().split('T')[0];

const uploadImageToReddit = async (base64Data: string, reddit: any) => {
  try {
    // Strip the "data:image/png;base64," prefix
    const base64String = base64Data.split(',')[1];
   
    // Convert base64 to Uint8Array (Binary Buffer)
    const binaryString = atob(base64String);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
   
    // Create a Blob
    const fileBlob = new Blob([bytes], { type: 'image/png' });
   
    // Use Devvit's internal media uploader (Requires app to have media permissions)
    const uploadResult = await reddit.uploadMedia({
      file: fileBlob,
      type: 'image',
    });
   
    return uploadResult.mediaUrl; // Returns the hosted Reddit image URL
  } catch (err) {
    console.error("Media upload failed:", err);
    return null;
  }
};

// --- 1. OUTLINE SUBMISSION ---
api.post('/submit-outline', async (c) => {
  const { postId, subredditName } = context;
  if (!postId || !subredditName) return c.json<SubmitOutlineResponse>({ success: false, message: 'Missing context' }, 400);

  try {
    const rawUsername = await reddit.getCurrentUsername();
    const username = typeof rawUsername === 'string' ? rawUsername : 'anonymous';
    const isDev = ADMIN_USERNAMES.includes(username);

    // RATE LIMIT CHECK: 1 Base Outline Per Day
    if (!isDev) {
      const today = getTodayString();
      const limitKey = `limit:outline:${username}:${today}`;
      const alreadySubmitted = await redis.get(limitKey);
     
      if (alreadySubmitted) {
        return c.json<SubmitOutlineResponse>({ success: false, message: 'You can only submit one base outline per day!' }, 400);
      }
     
      // Lock them out for the rest of the day (Expires in 24 hrs)
      await redis.set(limitKey, "1", { expiration: new Date(Date.now() + 86400000) });
    }

    const { canvasData } = await c.req.json<SubmitOutlineRequest>();
    const timestamp = Date.now();
    const outlineId = `outline:${timestamp}:${username}`;

    await redis.hSet(outlineId, { author: username, data: canvasData, createdAt: timestamp.toString() });
    await redis.zAdd('outlines:global', { member: outlineId, score: timestamp });

    const newPost = await reddit.submitCustomPost({
      title: `New Trace Twist by u/${username}!`,
      subredditName: subredditName,
    });

    await redis.set(`post:${newPost.id}:outlineId`, outlineId);

    // GRANT XP
    await handleOutlineSubmitted(username, redis as any, reddit as any, subredditName);

    return c.json<SubmitOutlineResponse>({ success: true, message: 'Outline saved!', outlineId, postUrl: newPost.url });
  } catch (error) {
    console.error(`Submission Error:`, error);
    return c.json<SubmitOutlineResponse>({ success: false, message: 'Failed to save.' }, 500);
  }
});

// --- 2. TWIST SUBMISSION ---
api.post('/submit-twist', async (c) => {
  const { postId, subredditName } = context;
  if (!postId || !subredditName) {
    return c.json({ success: false, message: 'Missing context' }, 400);
  }

  try {
    const { canvasData, outlineId } = await c.req.json();
    const rawUsername = await reddit.getCurrentUsername();
    const username = typeof rawUsername === 'string' ? rawUsername : 'anonymous';
    const isDev = ADMIN_USERNAMES.includes(username);

    // RATE LIMIT CHECK: 1 Twist per specific Outline per Day
    if (!isDev && outlineId) {
      const today = getTodayString();
      const limitKey = `limit:twist:${outlineId}:${username}:${today}`;
      const alreadySubmitted = await redis.get(limitKey);
     
      if (alreadySubmitted) {
        return c.json({ success: false, message: 'You have already twisted this trace today!' }, 400);
      }
     
      // Lock them out for this specific outline for 24 hrs
      await redis.set(limitKey, "1", { expiration: new Date(Date.now() + 86400000) });
    }

    const timestamp = Date.now();
    const twistId = `twist:${timestamp}:${username}`;
    let mediaUrl = "";

    // --- MEDIA UPLOAD ---
    try {
      if (canvasData && canvasData.image) {
        const response = await media.upload({
          url: canvasData.image,
          type: 'image',
        });
        mediaUrl = response?.mediaUrl || "";
      }
    } catch (uploadError) {
      console.error("Media upload failed (Safely continuing):", uploadError);
    }

    // --- NATIVE REDDIT COMMENT ---
    let commentUrl = "";
    try {
      const rawPostId = String(postId);
      const cleanPostId = rawPostId.startsWith('t3_') ? rawPostId : `t3_${rawPostId}`;
      const targetId = cleanPostId as `t3_${string}`;

      let comment;

      if (mediaUrl) {
        const commentRichtext = new RichTextBuilder()
          .heading({ level: 6 }, (h) => {
            h.rawText(`🎨 u/${username} just twisted this trace!`);
          })
          .paragraph((p) => {
            p.image({ mediaUrl: mediaUrl });
          });

        comment = await reddit.submitComment({
          id: targetId,
          richtext: commentRichtext,
        });
      } else {
        const textFallback = `🎨 **u/${username}** just twisted this trace!\n\n*(Open the app to view the gallery)*`;
        comment = await reddit.submitComment({
          id: targetId,
          text: String(textFallback),
        });
      }
     
      commentUrl = comment?.permalink || "";

      // Safely attempt to auto-approve
      if (comment?.id) {
        try {
          await reddit.approve(comment.id);
        } catch (commentErr) {
          console.error("Failed to auto approve comment:", commentErr);
        }
      }
    } catch (commentErr) {
      console.error("Failed to post comment:", commentErr);
    }

    // --- SAVE TO REDIS ---
    const twistData = {
      id: String(twistId),
      author: String(username),
      data: String(canvasData?.json || "{}"),
      commentUrl: String(commentUrl),
      imageUrl: String(mediaUrl),
      createdAt: String(timestamp),
      upvotes: "0"
    };

    await redis.hSet(twistId, twistData);
    await redis.zAdd(`outline:${outlineId}:twists`, { member: twistId, score: timestamp });

    return c.json({ success: true, message: 'Twist submitted successfully!' });

  } catch (error) {
    console.error('Submit Twist Critical Error:', error);
    return c.json({ success: false, message: 'Server failed to submit twist.' }, 500);
  }
});

// --- 3. UPVOTE TWIST ---
api.post('/upvote-twist', async (c) => {
  const { subredditName } = context;
  if (!subredditName) return c.json({ success: false, newUpvotes: 0, message: 'Missing context' }, 400);

  try {
    const { twistId } = await c.req.json();
    const voter = await reddit.getCurrentUsername() ?? 'anonymous';
   
    // Create a unique key for this specific user and twist
    const voteKey = `vote:${twistId}:${voter}`;
   
    // 1. Check if they already voted
    const alreadyVoted = await redis.get(voteKey);
   
    if (alreadyVoted) {
      return c.json({ success: false, newUpvotes: 0, message: 'You already voted for this twist!' }, 400);
    }

    // 2. Lock in their vote so they can't vote again
    await redis.set(voteKey, "1");

    // 3. Increment the actual upvote counter
    const newUpvotes = await redis.hIncrBy(twistId, 'upvotes', 1);
    const twistAuthor = (await redis.hGet(twistId, 'author')) ?? 'anonymous';
   
    // 4. Award XP!
    await handleUpvote(voter, twistAuthor, redis, reddit, subredditName);
   
    return c.json({ success: true, newUpvotes });
  } catch (error) {
    console.error('Upvote Error:', error);
    return c.json({ success: false, newUpvotes: 0, message: 'Failed to upvote' }, 500);
  }
});

// --- 4. INITIALIZATION ---
api.get('/init', async (c) => {
  const { postId } = context;
  if (!postId) return c.json({ status: 'error', message: 'postId missing' }, 400);

  try {
    const username = await reddit.getCurrentUsername() ?? 'anonymous';
    const linkedOutlineId = await redis.get(`post:${postId}:outlineId`);
   
    let hasOutline = false;
    let outlineAuthor = null;
    let outlineData = null;
    const xpKey = `user:${username}:xp`;
    const rawXp = await redis.get(xpKey);
    const userXp = parseInt(rawXp || '0', 10);
    const userLevel = Math.floor(userXp / 100) + 1;
    const userStreak = await updateAndGetStreak(username, redis as any, false);


    if (linkedOutlineId) {
      hasOutline = true;
      const outlineHash = await redis.hGetAll(linkedOutlineId);
      outlineAuthor = outlineHash.author ?? 'someone';
      outlineData = outlineHash.data ?? null;
    }

    return c.json({
      type: 'init',
      postId,
      username,
      hasOutline,
      outlineId: linkedOutlineId,
      outlineAuthor,
      outlineData,
      userXp,     // Send to frontend
      userLevel,   // Send to frontend
      userStreak  
    });
  } catch (error) {
    return c.json({ status: 'error', message: 'Init failed' }, 500);
  }
});

// --- 5. GET GALLERY ---
api.get('/get-gallery', async (c) => {
  const outlineId = c.req.query('outlineId');
  if (!outlineId) return c.json<GetGalleryResponse>({ success: false, twists: [], message: 'No outline ID' }, 400);

  try {
    const twistIds = await redis.zRange(`outline:${outlineId}:twists`, 0, -1, { by: 'rank', reverse: true });
    const twists = [];
    for (const id of twistIds) {
      const twistData = await redis.hGetAll(id.member);
      if (twistData) {
         twists.push({
          id: twistData.id,
          author: twistData.author,
          data: twistData.data,
          commentUrl: twistData.commentUrl || "",
          imageUrl: twistData.imageUrl || "", // ADD THIS HERE
          upvotes: parseInt(twistData.upvotes || "0", 10)
        });
      }
    }
    return c.json<GetGalleryResponse>({ success: true, twists });
  } catch (error) {
    return c.json<GetGalleryResponse>({ success: false, twists: [], message: 'Failed' }, 500);
  }
});

// --- GET LEADERBOARDS ---
api.get('/leaderboards', async (c) => {
  try {
    const weeklyKey = getWeeklyKey();
   
    // Fetch top 10 for both leaderboards (highest score first)
    const weeklyData = await redis.zRange(weeklyKey, 0, 9, { by: 'rank', reverse: true });
    const hofData = await redis.zRange('leaderboard:hall_of_fame', 0, 9, { by: 'rank', reverse: true });

    const formatEntry = (entry: any) => ({
      username: entry.member,
      score: entry.score
    });

    return c.json<LeaderboardResponse>({
      success: true,
      weekly: weeklyData.map(formatEntry),
      hallOfFame: hofData.map(formatEntry)
    });
  } catch (error) {
    console.error('Leaderboard Fetch Error:', error);
    return c.json<LeaderboardResponse>({ success: false, weekly: [], hallOfFame: [], message: 'Failed to load leaderboards' }, 500);
  }
});

