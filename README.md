<div align="center">

  <h1>🛵 INoqta Delivery</h1>
  <p><strong>Full-Stack Hyperlocal Delivery & Quick-Commerce Platform</strong></p>
  <p>Connecting Customers, Local Shops (Hanout), Restaurants, and Drivers in Real Time.</p>

  <p>
    <img src="https://img.shields.io/badge/React_Native-Expo-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo" />
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Redux_Toolkit-764ABC?style=for-the-badge&logo=redux&logoColor=white" alt="Redux Toolkit" />
    <img src="https://img.shields.io/badge/Node.js-Express-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" />
    <img src="https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
    <img src="https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socket.io&logoColor=white" alt="Socket.IO" />
    <img src="https://img.shields.io/badge/Firebase_FCM-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase" />
  </p>

  <p>
    <a href="#-key-features">Features</a> •
    <a href="#%EF%B8%8F-system-architecture">Architecture</a> •
    <a href="#-project-structure">Project Structure</a> •
    <a href="#-getting-started">Getting Started</a> •
    <a href="#-building-the-android-apk">Android APK</a> •
    <a href="#-api--real-time-events">API & Sockets</a>
  </p>

</div>

---

## 📖 Overview

**INoqta Delivery** is a multi-role, real-time on-demand delivery ecosystem built for local commerce (starting in Al Hoceima, Morocco). The platform unifies four core user journeys inside a single cross-platform mobile experience backed by a real-time Node.js + MongoDB + Socket.IO server:

1. **Customers (`CLIENT`):** Browse nearby restaurants and local grocery shops (*Hanout*), customize items with radio/checkbox option groups, claim discounted **Super Deals**, track orders live on OpenStreetMap, and chat with merchants or drivers.
2. **Merchants & Shop Owners (`MERCHANT`):** Manage store profile, GPS coordinates, operating hours, dynamic menus/inventory, live order queues, failed-order liquidation deals, and direct customer/driver chat.
3. **Delivery Drivers (`DRIVER`):** Receive instant real-time order broadcasts, view pickup/drop-off routes and earnings, navigate via external maps, call stores/customers, and update delivery milestones.
4. **External Partner Ecosystem:** Full REST + WebSocket APIs allowing standalone Shop Owner and Restaurant Owner apps to connect seamlessly to the core dispatch engine.

---

## ✨ Key Features

### 🛒 Customer Experience (`app/(client)`)
* **Multi-Vertical Storefront:** Seamlessly switch between Restaurants, Fast Food, Pizzerias, and local *Hanout* / *Épicerie* stores.
* **Rich Product Customization:** Support for required single-select (`RADIO`) and multi-select (`CHECKBOX`) add-ons, promotional discounts, and time-windowed availability.
* **Super Deals & Liquidation:** Claim time-limited discounted meals created from unclaimed or surplus merchant orders.
* **Live Order Tracking & Grace Window:** Real-time status timeline (`PENDING_REVIEW` → `PREPARING` → `READY_FOR_PICKUP` → `IN_DELIVERY` → `DELIVERED`) with OpenStreetMap integration.

### 🏪 Merchant & Restaurant Dashboard (`app/(merchant)`)
* **Store & Profile Management:** Update cover photography, delivery time estimates, contact info, and GeoJSON `[longitude, latitude]` map pins.
* **Embedded Menu & Tag Engine:** Create, edit, and toggle product availability ("Sold Out") in real time with dynamic category tags and option groups.
* **Atomic Order Workflow:** Accept incoming orders, track driver assignment, mark orders ready for pickup, or decline with mandatory refusal reasons.
* **Failed-Delivery Liquidation:** Convert unreachable customer orders into 3-hour flash **Super Deals** (`DEAL`), store returns (`RETURN`), or write-offs (`LOSS`).

### 🛵 Driver App (`app/(driver)`)
* **Live Dispatch Feed:** Instant WebSocket alerts (`orderAvailable`) with earnings badges, store distance, and cooldown protection.
* **Step-by-Step Delivery Timeline:** Clear pickup and drop-off cards with one-tap phone calls and external GPS navigation.
* **Background-Resilient Sync:** Combines Socket.IO rooms with Firebase Cloud Messaging (FCM) push notifications and foreground state recovery.

### ⚡ Real-Time & Security Architecture
* **Identity-Aware WebSocket Lifecycle:** Clean socket initialization and teardown (`disconnectSocket()`) on logout/account switching to prevent cross-role session leaks.
* **Dual-Channel In-App Chat:** Dedicated Socket.IO rooms (`<orderId>_client_merchant` and `<orderId>_merchant_driver`) backed by MongoDB persistence and FCM push alerts.
* **Trust & Reliability Scoring:** Built-in user reliability scoring (`score_fiabilite`) and order completion tracking.

---

## 🏗️ System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        INoqta Mobile App (Expo / RN)                    │
│  ┌────────────────┐    ┌────────────────────┐    ┌───────────────────┐  │
│  │  Client Views  │    │   Merchant Views   │    │   Driver Views    │  │
│  └───────┬────────┘    └─────────┬──────────┘    └─────────┬─────────┘  │
│          └───────────────────────┼─────────────────────────┘            │
│                                  ▼                                      │
│              Redux Toolkit Store + Persistent AsyncStorage              │
│                 REST Client (Fetch)  ◄──►  Socket.IO Client             │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │ HTTPS / WSS
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     Node.js + Express Backend (:3000)                   │
│  ┌────────────────────┐  ┌──────────────────┐  ┌─────────────────────┐  │
│  │   REST API Routes  │  │ Socket.IO Server │  │  Multer File Upload │  │
│  │ /api/merchants     │  │ Room Dispatcher  │  │  /uploads/*         │  │
│  │ /api/orders        │  │ & Live Chat      │  │                     │  │
│  └─────────┬──────────┘  └────────┬─────────┘  └──────────┬──────────┘  │
└────────────┼──────────────────────┼───────────────────────┼─────────────┘
             │                      │                       │
             ▼                      ▼                       ▼
     ┌───────────────┐      ┌───────────────┐      ┌─────────────────┐
     │    MongoDB    │      │ Firebase FCM  │      │ Local / Cloud   │
     │   (Mongoose)  │      │ Push Service  │      │ Media Storage   │
     └───────────────┘      └───────────────┘      └─────────────────┘
```

### Order State Machine

```text
PENDING_REVIEW ──► WAITING_FOR_APPROVAL ──► WAITING_FOR_DRIVER ──► PREPARING ──► READY_FOR_PICKUP ──► IN_DELIVERY ──► DELIVERED
       │                    │                       │                  │                 │                 │
       └────────────────────┴───────────────────────┴──────────────────┴─────────────────┴─────────────────┴──► CANCELLED
```

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Mobile Frontend** | React Native, Expo SDK, Expo Router, TypeScript |
| **State & Storage** | Redux Toolkit, `@react-native-async-storage/async-storage` |
| **Maps & Location** | OpenStreetMap (WebView / Leaflet), `expo-location` |
| **Backend Runtime** | Node.js, Express.js |
| **Database** | MongoDB, Mongoose ODM (with GeoJSON `2dsphere` coordinates) |
| **Real-Time & Push** | Socket.IO, Firebase Cloud Messaging (`@react-native-firebase/messaging`, Notifee) |
| **Media Handling** | Multer (`multipart/form-data`), `expo-image-picker` |

---

## 📂 Project Structure

```text
DeliveryApp/
├── app/                          # Expo Router file-based navigation
│   ├── (client)/                 # Customer storefront, cart, deals & tracking
│   ├── (driver)/                 # Driver opportunities, active deliveries & profile
│   ├── (merchant)/               # Store dashboard, menu builder & order management
│   ├── _layout.tsx               # Root providers, Redux store & Socket lifecycle
│   └── index.tsx                 # Role-based authentication & entry router
├── backend/                      # Node.js + Express API & WebSocket server
│   ├── models/                   # Mongoose schemas (User, Merchant, Order, Deal, Message)
│   ├── routes/                   # REST endpoints (merchantRoutes, orderRoutes, etc.)
│   ├── services/                 # Push notification & background timer services
│   ├── uploads/                  # Uploaded store covers and product images
│   └── server.js                 # Express & Socket.IO server entry point
├── components/                   # Reusable UI components & map wrappers
├── constants/                    # Theme colors, typography & configuration
├── hooks/                        # Custom hooks (`use-websocket.ts`, etc.)
├── src/                          # Redux slices (`authSlice`, `merchantSlice`, `orderSlice`)
├── android/                      # Native Android Gradle project
├── INoqta delivery.md            # Complete Partner & Merchant API Reference
├── inoqta-delivery-simple.md     # Quick-start Partner API Cheat Sheet
└── package.json
```

---

## 🚀 Getting Started

### Prerequisites

* **Node.js** `v18+` and **npm**
* **MongoDB** (local instance or MongoDB Atlas URI)
* **Android Studio / JDK 17** (for local Android builds and `adb` testing)
* **Firebase Project** with `google-services.json` placed in the project root

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/inoqta-delivery.git
cd inoqta-delivery
```

### 2. Start the Backend Server

```bash
cd backend
npm install
```

Create a `.env` file inside `backend/`:

```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/inoqta_delivery
JWT_SECRET=your_super_secret_jwt_key
```

Run the server:

```bash
node server.js
```

> **Tip (Exposing locally via ngrok):** If testing on physical Android devices over mobile data, run `ngrok http 3000` and update `API_URL` and `SOCKET_URL` in `src/store/` and `hooks/use-websocket.ts`.

### 3. Start the Mobile Application

From the root directory (`DeliveryApp/`):

```bash
npm install
npx expo start --clear
```

To compile and run directly on a connected Android device via ADB:

```bash
npx expo run:android
```

---

## 📦 Building the Android APK

To generate an optimized, standalone release APK for Android devices:

### 1. Enable ABI Splits & Resource Shrinking (`android/app/build.gradle`)
To keep the APK size lightweight (~25–35 MB instead of a 100 MB universal binary), ensure ABI splits are enabled inside `android { ... }`:

```groovy
splits {
    abi {
        reset()
        enable true
        universalApk false
        include "armeabi-v7a", "arm64-v8a"
    }
}
```

### 2. Assemble the Release APK

```powershell
cd android
.\gradlew.bat assembleRelease
```

Your production APK will be generated at:
```text
android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
```

Install it directly onto a connected device via ADB:

```powershell
adb install -r android\app\build\outputs\apk\release\app-arm64-v8a-release.apk
```

---

## 📡 API & Real-Time Events

Full partner documentation for external Shop Owner (*Hanout*) and Restaurant Owner integrations is available in this repository:

* 📘 **[Complete Partner API Reference](./INoqta%20delivery.md)** — Detailed payloads, order state machine rules, option group schemas, and recipes.
* ⚡ **[Simple API Cheat Sheet](./inoqta-delivery-simple.md)** — Quick-reference endpoint tables for rapid integration.

### Core Endpoints Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/register` | Register a new `CLIENT`, `MERCHANT`, or `DRIVER` account |
| `POST` | `/api/login` | Authenticate user and receive a 7-day JWT token |
| `GET` | `/api/merchants/all` | Fetch all active stores and their menus |
| `GET` | `/api/merchants/owner/:userId` | Retrieve store profile and menu for a merchant owner |
| `POST` | `/api/merchants/:shopId/products` | Add a menu product (`multipart/form-data` + JSON options/tags) |
| `GET` | `/api/merchants/merchant/:userId` | Fetch live and historical orders for a store |
| `PATCH` | `/api/merchants/orders/:orderId/accept` | Atomically accept an incoming order |
| `PATCH` | `/api/orders/:orderId/status` | Advance order lifecycle or cancel with reason |

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is proprietary software built for **INoqta Delivery**. All rights reserved.
