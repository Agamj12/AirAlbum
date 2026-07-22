# Technical & System Requirements

This document outlines the software environment, hardware, and browser requirements needed to run and develop the **AirAlbum** application.

---

## 💻 Hardware Requirements

- **Camera**: An integrated webcam or external USB camera capable of at least `720p` video stream at `30 FPS`.
- **Processor**: Dual-core CPU (quad-core recommended) to support concurrent browser rendering (Three.js) and machine learning tracking (MediaPipe Hand Landmarker).
- **Graphics (GPU)**: A WebGL 2.0 compatible hardware graphics chip (integrated GPU is sufficient).
- **RAM**: Minimum 4GB memory (8GB recommended) to comfortably run model inference and render textures.

---

## 🌐 Browser Requirements

The application requires modern web browsers with the following features enabled:

- **WebGL 2.0**: For rendering the 3D photo cloud workspace.
- **Web Assembly (WASM)**: Required by MediaPipe's vision library for compiled tracking execution.
- **HTTPS or Localhost**: Browsers block webcam access (`navigator.mediaDevices.getUserMedia`) on insecure origins. The site must be served over local loopback (`http://localhost/` or `http://127.0.0.1/`) or secure `https://` protocols in production.
- **IndexedDB Support**: For persistent offline storage of uploaded photo records and position coordinates.

---

## 🛠️ Software & Dependency Requirements

The development and execution environment requires the following software versions:

### 1. Development Tools
- **Node.js**: `v18.x` or newer (LTS recommended).
- **npm**: `v9.x` or newer.
- **TypeScript**: `v5.7.x` or newer.

### 2. Frontend Libraries
- **React**: `v19.0.0`
- **React DOM**: `v19.0.0`
- **Three.js**: `^0.171.0` (3D scene rendering)
- **Zustand**: `^5.0.2` (state management)
- **Lucide React**: `^0.468.0` (UI icons)

### 3. Machine Learning Libraries
- **MediaPipe Tasks Vision**: `@mediapipe/tasks-vision` `^0.10.18`
- **Hand Landmarker Task Model**:
  - Model Path: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task` (downloaded dynamically at runtime or loaded from local environment variables).
  - WASM Files: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm` (loaded at runtime).

### 4. Build System
- **Vite**: `^6.0.5`
- **PostCSS**: `^8.4.49`
- **Tailwind CSS**: `^3.4.17`
- **Autoprefixer**: `^10.4.20`
