# 🌌 AirAlbum

> **Your memories, floating around you.**

AirAlbum is an immersive 3D web-based photo workspace that allows you to interact with your image gallery using natural hand gestures. Built with **React 19**, **Three.js (WebGL)**, and **MediaPipe Hand Landmarker**, it creates a floating cloud of photo cards that you can manipulate in space.

---

## ✨ Features

- **3D Interactive Workspace**: High-performance WebGL environment containing your photo collection.
- **Natural Hand Gestures**: Move, scale, rotate, favorite, preview, and delete photos using your web camera.
- **Implicit Point-to-Select**: Point your index finger to hover over a photo card (it smoothly pops and scales up), and hold for 0.8 seconds to select/switch selection. No distracting virtual cursor or dot overlay is rendered.
- **3D Bin & Deletion Physics**: A glowing 3D glass trash bin in the bottom-right corner. Deleting a photo triggers a smooth, spinning throw-to-bin physics-style animation.
- **Cosmic Purple Theme**: Sleek dark mode glassmorphism with glowing radial gradients, purple/indigo particle systems, and matching custom typography.
- **Collapsible Gesture Guide**: An on-screen panel detailing hand-gestures to guide new users.
- **Offline Storage**: Your images and workspace layout structures are saved locally and securely in the browser using **IndexedDB**.

---

## 🖐️ Gesture Reference Guide

| Gesture | Action | Description |
| :--- | :--- | :--- |
| **🤏 Pinch & Drag** | Move Photo | Pinch index finger + thumb together over a card to grab and reposition it. |
| **👆 Index Point** | Hover & Select | Point your index finger to hover a card (pop-scale). Dwell (hold) for `0.8s` to select it or switch selection. |
| **🔄 Wrist Twist** | Rotate Photo | Twist your wrist while grabbing (pinching) a card to rotate it. |
| **👐 Spread / Close** | Scale Photo | Use two hands and change the distance between them to resize photo cards. |
| **👋 Hand Flick** | Spin Space | Flick one open hand quickly left/right or up/down to spin the entire photo cloud. |
| **✊ Solid Fist** | Stop Motion | Make a fist to stop scene spin or close the fullscreen lightbox. |
| **✌️ Peace Sign** | Fullscreen Preview | Hold a peace sign for `0.8s` to open the hovered photo in a blurred fullscreen lightbox. |
| **👍 Thumbs Up** | Star Favorite | Hold thumbs up for `0.8s` on a selected photo to toggle its gold star badge. |
| **👎 Thumbs Down** | Delete Photo | Hold thumbs down for `0.8s` or drag a card to the 3D Bin to trigger the throw-to-bin deletion animation. |

---

## 🛠️ Tech Stack

- **Core**: React 19, TypeScript, Vite, HTML5, Vanilla CSS (PostCSS/Tailwind)
- **3D Engine**: Three.js (WebGLRenderer, EffectComposer, OutlinePass)
- **Machine Learning**: MediaPipe Vision Tasks (Hand Landmarker Model)
- **State & Storage**: Zustand, IndexedDB (local database for photo blobs and layouts)

---

## 🚀 Installation & Getting Started

### Prerequisites

- **Node.js**: `v18.x` or higher
- **Package Manager**: `npm`
- **Hardware**: Webcam (required for gesture control features)
- **Browser**: Modern browser with WebGL enabled (Chrome, Edge, Firefox, Safari)

### Installation Steps

1. **Clone the Repository**
   ```bash
   git clone <repository-url>
   cd AirAlbum
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Start Development Server**
   ```bash
   npm run dev
   ```
   The application will be running locally at `http://localhost:5173/`.

4. **Production Build**
   ```bash
   npm run build
   ```
   This will bundle the assets into the `dist` directory.

---

## 🔒 Security & Privacy

All image processing and machine learning hand tracking are performed **entirely locally in the browser**. No camera feeds or uploaded images are sent to any external servers. Your photo memories remain 100% private.
