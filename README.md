# 🎨 Trace Twist

**Trace Twist** is a 100% community-driven, asynchronous drawing game built exclusively for Reddit using the Devvit platform. One user sets the outline (the "Trace"), which generates a custom post. The rest of the community jumps into that post to remix it (the "Twist").

---

## ✨ Features

* **Community Post Generation:** Anyone can be a creator. Submitting a new outline automatically spawns a dedicated post on the subreddit for others to play.
* **Interactive Web Canvas:** A custom-built Neo-brutalist drawing application using React and Fabric.js with advanced vector locking to protect the original trace.
* **XP & Leveling Engine:** Players earn XP for drawing, maintaining daily streaks, and getting upvotes. The app automatically syncs their level to their native Reddit Subreddit Flair!
* **Native Media Uploads:** Finished twists are compressed, safely uploaded to Reddit's media CDN via Devvit, and posted directly into the thread's comments as images.
* **Dual Leaderboards:** Track the most active artists (Weekly XP) and the most inspiring outline creators (Hall of Fame).
* **Strict Anti-Spam:** Server-side rate limiting ensures users can only submit one base outline per day, keeping the subreddit feed clean and high-quality.

---

## 🔮 Roadmap

* **Daily Outline Feature:** An automated system to highlight and pin the best community-generated trace every 24 hours.
* **Co-Op Mode:** Multiplayer trace generation before publishing.
* **Subreddit Contests:** Exclusive, time-limited drawing events.

---

## 🛠️ Tech Stack

* **[Devvit](https://developers.reddit.com/):** Reddit App Framework
* **React & TypeScript:** Frontend Core
* **Fabric.js:** Vector Canvas Engine
* **Redis:** State, Leaderboards, and Rate Limiting
* **Hono:** API Routing

---

## 🚀 Local Development Setup

To run Trace Twist locally, ensure you have **Node.js** and the **Devvit CLI** installed.

1. **Install the Devvit CLI:**
   ```bash
   npm install -g @devvit/cli
   ```

2. **Authenticate with Reddit:**
   ```bash
   devvit login
   ```

3. **Install Project Dependencies:**
   ```bash
   npm install
   ```

4. **Start the Local Playtest Server:**
   ```bash
   devvit playtest <your-test-subreddit>
   ```

---

## ⚙️ App Permissions (`devvit.json`)

This app requires specific permissions to function properly. Ensure your configuration includes the following fields:

| Permission | Description |
| :--- | :--- |
| `"media": true` | Required for uploading canvas thumbnail images to Reddit comments. |
| `"reddit": true` | Required for updating flairs, submitting custom posts, and posting native comments. |
| `"redis": true` | Required for storing outlines, twists, and XP/leaderboard data. |

---

## 📜 License

MIT License
