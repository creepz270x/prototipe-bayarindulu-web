# BayarinDulu - Dokumentasi Teknis untuk Flutter Migration

> **Tujuan dokumen**: Menjadi panduan lengkap bagi AI Agent mobile developer untuk membangun ulang aplikasi BayarinDulu dalam Flutter, dengan fidelitas fitur dan alur kerja yang identik.

---

## 1. Ringkasan Aplikasi

**BayarinDulu** adalah aplikasi split-bill kolaboratif berbasis grup. Pengguna membuat "Project" (grup), menambahkan "Activity" (kegiatan/transaksi), lalu mencatat item belanjaan yang dibagi ke peserta. Aplikasi menghitung otomatis siapa yang menalang (piutang) dan siapa yang ditalangi (hutang), serta menyediakan alur pembayaran dengan bukti transfer dan verifikasi.

### Bahasa UI
Seluruh UI menggunakan **Bahasa Indonesia**. Semua label, toast, error message harus dalam Bahasa Indonesia.

### Mata Uang
Format: **IDR (Rupiah)** — `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })`

---

## 2. Tech Stack Saat Ini (Web) → Target (Flutter)

| Layer | Web (Saat Ini) | Flutter (Target) |
|---|---|---|
| Framework | React 19 + Vite | Flutter |
| Styling | TailwindCSS 4 | Flutter Widgets / Theme |
| Animation | Framer Motion (`motion/react`) | Flutter `AnimatedSwitcher`, `Hero`, `rive` |
| State | React hooks (`useState`, `useMemo`, `useEffect`) | Provider / Riverpod / BLoC |
| Backend | Firebase Firestore (client-side SDK) | `cloud_firestore` package |
| Auth | Firebase Auth (Google + Email/Password) | `firebase_auth` + `google_sign_in` |
| AI/OCR | Google Gemini API (`@google/genai`) | `google_generative_ai` dart package |
| Toast | `react-hot-toast` | `fluttertoast` / `ScaffoldMessenger` |
| Icons | `lucide-react` | `lucide_icons` / Material Icons |
| Image Crop | `react-easy-crop` | `image_cropper` package |
| Image Zoom | `react-zoom-pan-pinch` | `photo_view` package |
| Avatar | DiceBear API (URL-based SVG) | Same URL via `CachedNetworkImage` |

---

## 3. Firebase Configuration

```json
{
  "projectId": "gen-lang-client-0378459794",
  "appId": "1:40392950658:web:04558811c52587a60c059b",
  "apiKey": "AIzaSyDLJR9Ktemjd62rSb0zYALK4P7Uw0HUamQ",
  "authDomain": "gen-lang-client-0378459794.firebaseapp.com",
  "firestoreDatabaseId": "ai-studio-1be2b9d2-f0a1-42b6-b168-6d5ef8851a30",
  "storageBucket": "gen-lang-client-0378459794.firebasestorage.app",
  "messagingSenderId": "40392950658"
}
```

> **PENTING**: Firestore menggunakan **named database** (`firestoreDatabaseId`), bukan default `(default)`. Di Flutter, gunakan: `FirebaseFirestore.instanceFor(app: app, databaseId: 'ai-studio-1be2b9d2-f0a1-42b6-b168-6d5ef8851a30')`.

---

## 4. Data Models

### 4.1 UserProfile (Firestore: `users/{userId}`)

```dart
class UserProfile {
  String id;           // Firebase Auth UID
  String name;
  String? email;
  String avatar;       // URL (DiceBear or Google photo)
  String? paymentMethod; // Free text: "BCA 1234567 a/n Nama"
  String? geminiApiKey;  // Optional personal Gemini key
  String? role;          // 'admin' | 'user' (reserved)
  String createdAt;      // ISO 8601
}
```

### 4.2 Participant (Embedded in Project)

```dart
class Participant {
  String id;              // Random ID or Firebase UID
  String name;
  String? avatar;         // DiceBear URL
  String? paymentMethod;
  String? userId;         // Linked Firebase Auth UID (null if unclaimed)
  String? userName;       // Linked user's display name
  String? userEmail;      // Linked user's email
}
```

### 4.3 Project (Firestore: `projects/{projectId}`)

```dart
class Project {
  String id;               // Random alphanumeric uppercase (9 chars)
  String title;
  String date;             // "12 Mei" format
  String status;           // 'running' | 'completed'
  List<Participant> participants;
  List<String> participantIds;  // UIDs for Firestore query
  String creatorId;        // Firebase UID of creator
  // activities are in subcollection, NOT embedded
}
```

### 4.4 Activity (Firestore: `projects/{projectId}/activities/{activityId}`)

```dart
class Activity {
  String id;               // Random alphanumeric uppercase (9 chars)
  String projectId;
  String title;
  String date;
  String status;           // 'running' | 'waiting' | 'completed'
  List<BillItem> items;
  double totalAmount;
  List<String> participantIds;
  List<String>? settledParticipantIds;  // IDs yang sudah lunas
  List<PaymentProof>? paymentProofs;
  String? receiptUrl;      // Base64 image of receipt
  String? creatorId;       // Firebase UID of activity creator
}
```

### 4.5 BillItem (Embedded in Activity.items)

```dart
class BillItem {
  String id;
  String name;
  double price;          // Total price (already includes qty & tax)
  int quantity;
  List<String> participants;  // participant IDs yang ikut patungan
  String paidBy;             // participant ID yang bayar duluan
  bool? isEachMode;          // true = "Menu Sama" (price × jumlah peserta)
}
```

### 4.6 PaymentProof (Embedded in Activity.paymentProofs)

```dart
class PaymentProof {
  String participantId;
  String imageUrl;       // Base64 JPEG string
  String timestamp;      // ISO 8601
  String status;         // 'pending' | 'verified' | 'rejected'
}
```

---

## 5. Firestore Database Structure

```
firestore/
├── users/
│   └── {userId}           → UserProfile document
└── projects/
    └── {projectId}        → Project document (WITHOUT activities array)
        └── activities/
            └── {activityId} → Activity document (WITH items array embedded)
```

### Query Patterns

| Operation | Query |
|---|---|
| Get user's projects | `where('participantIds', arrayContains, uid)` OR `where('creatorId', '==', uid)` — combined with Firestore `or()` |
| Get activities | `collection('projects/{pid}/activities')` — listen all docs |
| Join project | `getDoc('projects/{code}')` then merge update |

---

## 6. Authentication System

### 6.1 Supported Methods
1. **Google Sign-In** — `signInWithPopup` (web) → `GoogleSignIn` + `signInWithCredential` (Flutter)
2. **Email/Password Register** — `createUserWithEmailAndPassword`
3. **Email/Password Login** — `signInWithEmailAndPassword`
4. **Password Reset** — `sendPasswordResetEmail`

### 6.2 Auth Flow
```
App Start → onAuthStateChanged listener
  ├── No user → Show LoginPage
  └── User exists → Listen Firestore users/{uid}
       ├── Profile exists → Set userProfile, loading = false
       └── Profile NOT exists → Create initial profile:
            {
              id: uid,
              name: displayName || email.split('@')[0] || 'Anonymous',
              email: email,
              avatar: photoURL || dicebear URL,
              createdAt: ISO timestamp
            }
```

### 6.3 Error Messages (Indonesian)
- `auth/wrong-password` → "Kata sandi salah. Silakan periksa kembali."
- `auth/user-not-found` → "Email tidak terdaftar."
- `auth/invalid-credential` → "Email atau kata sandi salah."
- `auth/email-already-in-use` → "Email sudah terdaftar."
- `auth/weak-password` → "Kata sandi terlalu lemah. Minimal 6 karakter."
- `auth/invalid-email` → "Format email tidak valid."

---

## 7. Navigation & Screen Architecture

```
                    ┌──────────────┐
                    │  LoginPage   │  (unauthenticated)
                    └──────┬───────┘
                           │ auth success
                    ┌──────▼───────┐
              ┌─────│  Dashboard   │─────┐
              │     └──────┬───────┘     │
              │            │             │
       ┌──────▼──────┐  ┌──▼──────────┐  │
       │ ProfilePage │  │ ProjectRoom │  │
       └─────────────┘  └──────┬──────┘  │
                               │         │
                        ┌──────▼──────┐  │
                        │ActivityRoom │  │
                        └─────────────┘  │
                                         │
              Modals (overlay):          │
              ├── CreateProjectModal ────┘
              ├── JoinProjectModal
              └── Various confirmation dialogs
```

### View States
- `'dashboard'` — Main project list + balance summary
- `'project-details'` — Single project with activity list
- `'activity-room'` — Bill splitting detail view
- `'profile'` — User settings

---

## 8. Feature Specifications

### 8.1 Dashboard

**Header**: App logo "BayarinDulu" + profile avatar button (navigates to ProfilePage)

**Balance Card** (emerald green):
- **Total Piutang Saya**: Sum of positive balances across all active activities
- **Total Hutang Saya**: Sum of negative balances (unsettled only)
- Tapping either opens a detail modal listing per-activity breakdowns
- Shows count of active projects

**Join Project**: Input field for project code (uppercase), calls `joinProject(code)`

**Project List**: Cards showing:
- Project title, status badge ("Berjalan"/"Selesai")
- Participant avatars (max 3 + overflow counter)
- Activity count + total amount
- Context menu (⋮) for owner: Edit, Hapus (Delete)
- Tap → navigate to ProjectRoom

**FAB**: Green "+" button → opens CreateProjectModal

### 8.2 CreateProjectModal

- Input: Project name
- Participant manager: Add names (creates placeholder participants with DiceBear avatars)
- Current user auto-added as first participant with "(Saya)" label
- Cannot remove self
- Minimum 2 participants required
- Project ID: `Math.random().toString(36).substr(2, 9).toUpperCase()` (9 char random)
- Also used for **editing** existing projects (title + participants)

### 8.3 JoinProjectModal

Triggered by:
1. URL param `?join={projectId}` on app load
2. Manual code entry in Dashboard

**Flow**:
1. Fetch project data from Firestore
2. Show unclaimed participants (those without `userId`)
3. User can either:
   - **Claim existing identity** → Links their UID to that participant
   - **Join as new** → Creates new participant entry with their UID

### 8.4 ProjectRoom

**Header**: Back button, editable title (admin only), date, participant count, copyable project code

**Summary Card**: Total expenditure in large format

**Activity List**: 
- Each shows: title, date, item count, total amount
- Context menu (admin/creator only): Edit name, Delete
- Tap → navigate to ActivityRoom

**Add Activity**:
- Title input
- Creates with status 'running', empty items, creatorId = current user UID
- Activity ID: Same random generation as Project ID

### 8.5 ActivityRoom (Core Feature)

This is the most complex screen. It has these sections:

#### 8.5.1 Item List (Rincian Pesanan)
- Collapsible list of all bill items
- Each item shows: name, quantity, participant avatars, total price, per-person price
- "Masing2" badge if `isEachMode`
- Context menu (admin): Edit, Delete
- Tap item → Item Detail Modal

#### 8.5.2 AI Bill Scanner
- Camera/file input → sends image to Gemini API
- Shows scanned results as tappable chips
- Tapping a chip fills the add-item form
- Used items are grayed out

#### 8.5.3 Add/Edit Item Form
- **Non-admin users see "Mode Lihat Saja" overlay** — blocked from editing
- Fields:
  - Item name (text)
  - Quantity (number, default 1)
  - Unit price (formatted number input with thousand separators)
  - Split mode toggle: **"Patungan"** (shared) vs **"Menu Sama"** (each person pays full price)
  - Tax toggle: checkbox + percentage input (default 10%)
  - Payer selector: who paid upfront (tap to select participant)
  - Participant selector: who shares this item (multi-select with "Semua"/"Hapus" shortcuts)

**Price Calculation**:
```
unitPrice = rawPrice + (includeTax ? rawPrice × taxPercent / 100 : 0)
totalPrice = unitPrice × quantity
if (isEachMode) totalPrice = totalPrice × selectedParticipants.length
```

#### 8.5.4 Balance Calculation Algorithm

```
For each activity:
  1. Initialize shares[pid] = 0, paid[pid] = 0 for all participants
  2. For each item:
     - paid[item.paidBy] += item.price
     - splitAmount = item.price / item.participants.length
     - For each participant in item.participants:
       shares[pid] += splitAmount
  3. balance[pid] = paid[pid] - shares[pid]
     - Positive = mereka menalang (creditor/piutang)
     - Negative = mereka ditalangi (debtor/hutang)
  4. Settled adjustment:
     - For settled participants with negative balance:
       totalSettledDebt += |balance[pid]|, balance[pid] = 0
     - Reduce creditors proportionally by totalSettledDebt
```

#### 8.5.5 Status Tagihan Per Orang
- List all participants with their balance status
- Status labels: "Penalang" (creditor), "Ditalangi" (debtor), "🎉 Lunas" (settled)
- Expandable actions per participant:
  - **Debtor (self)**: See creditor payment info, upload proof, view pending status
  - **Creditor**: "TAGIH WA" button (compose WhatsApp message), "KONFIRMASI LUNAS" button
  - **Admin**: Can toggle settled status, verify/reject proofs
- Identity picker: If user not auto-linked, modal to claim participant identity

#### 8.5.6 Payment Proof Flow
```
Debtor uploads proof image
  → Image cropped (react-easy-crop) → saved as Base64 JPEG
  → PaymentProof created with status 'pending'
  → Creditor/Admin sees proof badge
  → Creditor/Admin can:
     ├── Verify → status = 'verified', participant added to settledParticipantIds
     └── Reject → status = 'rejected'
```

#### 8.5.7 Receipt Upload
- Admin can upload receipt photo (nota asli)
- Same crop flow → stored as `activity.receiptUrl` (Base64)
- Displayed in "Bukti Pembayaran" section with zoom viewer

#### 8.5.8 WhatsApp Integration
- **Copy Summary**: Generates WhatsApp-formatted text with all bill details
- **Individual Bill (TAGIH WA)**: Opens `wa.me/?text=...` with personalized message containing:
  - Person's name, amount owed
  - Itemized breakdown
  - Payment method of creditor

#### 8.5.9 Proof/Image Viewer
- Full-screen modal with pinch-to-zoom (`react-zoom-pan-pinch`)
- Zoom in/out buttons, reset button
- For Flutter: use `photo_view` package

### 8.6 ProfilePage

- Avatar display (from Google or DiceBear)
- **Editable name** — tap to edit inline, saves to Firestore `users/{uid}`
- Email display (read-only)
- Member since date
- **Payment Method** — expandable textarea, saved to Firestore profile
- **Gemini API Key** — saved to localStorage (web), use secure storage in Flutter
- **Logout** button

---

## 9. Gemini AI Service (Bill Scanner)

### Endpoint
Uses `@google/genai` SDK → Flutter equivalent: `google_generative_ai` package

### API Key Resolution
Priority: `localStorage('geminiApiKey')` → `userProfile.geminiApiKey` → `process.env.GEMINI_API_KEY`
In Flutter: Secure storage → Firestore profile → build config

### Implementation

```dart
// Model: "gemini-3-flash-preview" (or latest available)
// Input: Base64 image + prompt
// Output: Structured JSON array

// Prompt:
// "Extract menu items and their prices from this receipt. 
//  Return as a clean JSON list of objects with 'name' and 'price' properties. 
//  Ignore taxes or totals."

// Response schema enforced:
// Array of { name: String, price: Number }

// Image preprocessing:
// 1. Resize to max 800×800
// 2. Compress to JPEG quality 0.5
// 3. Strip data URI prefix if present
```

### Error Handling (Indonesian messages)
- Missing API key → "API Key Gemini tidak ditemukan. Silakan atur di Profil atau hubungi admin."
- API key error → "API Key Gemini bermasalah. Pastikan sudah benar di Profil."
- Network error → "Gangguan koneksi internet."
- Generic → "Gagal membaca bill. Pastikan foto jelas."

---

## 10. Image Handling

### Constraints
- **Firestore document size limit: 1MB** — all images stored as Base64 in documents
- Max cropped image: 850KB after Base64 encoding
- Total activity document (items + proofs + receipt): checked against 950KB
- JPEG quality: 0.5
- Max dimensions: 800×800 before upload

### Crop Flow
1. User selects image (camera/gallery)
2. Crop modal opens with aspect ratio 9:16
3. User adjusts crop area, zoom (1-3x), rotation (0-360°)
4. On confirm: crop → resize → compress → Base64 → save to Firestore

### Avatar System
- Default: `https://api.dicebear.com/7.x/avataaars/svg?seed={uid_or_name}`
- Google users: `user.photoURL`
- Stored as URL string, loaded via network image

---

## 11. Real-time Data Sync

### Listeners (Firestore `onSnapshot`)

1. **Auth state** → `onAuthStateChanged` — sets user
2. **User profile** → `onSnapshot(doc('users/{uid}'))` — sets userProfile
3. **Projects** → `onSnapshot(query('projects', or(where('participantIds', arrayContains, uid), where('creatorId', '==', uid))))` — sets project list
4. **Activities** → For each project, `onSnapshot(collection('projects/{pid}/activities'))` — sets activities per project

### Auto-sync Participant Data
When project snapshot fires, if current user's data in `participants[]` differs from their profile (name, avatar, email, paymentMethod), automatically writes updated participant data back to Firestore.

---

## 12. Permission & Role System

### Project Level
| Action | Who Can |
|---|---|
| Create project | Any authenticated user |
| Edit project (title, participants) | Creator only (`creatorId === uid`) |
| Delete project | Creator only |
| Add activity | Creator OR any participant |
| Edit activity title | Creator OR activity creator |
| Delete activity | Creator OR activity creator |

### Activity Level
| Action | Who Can |
|---|---|
| Add/edit/delete items | Admin only (project creator OR activity creator OR role='admin') |
| Upload payment proof | The debtor themselves (acting as that participant) |
| Verify/reject proof | Creditor (positive balance) OR admin (if not debtor) |
| Toggle settled status | Same as verify |
| Upload receipt | Admin only |
| Copy summary / WhatsApp | Any participant |

### `isAdmin` Check
```dart
isAdmin = (user.uid == project.creatorId) || 
          (user.uid == activity.creatorId) || 
          (userProfile.role == 'admin')
```

### `canVerify` Check
```dart
amICreditor = balance[actingAsId] > 1
isDebtor = balance[actingAsId] < -1
canVerify = amICreditor || (isAdmin && !isDebtor)
```

---

## 13. Firestore Security Rules Summary

| Collection | Read | Create | Update | Delete |
|---|---|---|---|---|
| `users/{uid}` | Any signed-in (get); own doc only (list) | Owner + verified | Owner + verified; only `name`, `avatar`, `paymentMethod` mutable | Not allowed |
| `projects/{pid}` | Signed-in (get); participant/creator (list) | Verified + self as creator | Creator (general) OR joining user (participants only) OR participant (sync) | Creator only |
| `activities/{aid}` | Participant of parent project | Verified + project participant + self as creator | Creator/project-creator (full) OR participant (limited fields) | Creator or project-creator |

---

## 14. Design System / UI Specifications

### Color Palette
| Token | Value | Usage |
|---|---|---|
| Primary | `emerald-600` (#059669) | Buttons, accents, positive balances |
| Primary Light | `emerald-50` (#ecfdf5) | Badges, backgrounds |
| Background | `slate-50` (#f8fafc) | Page background |
| Surface | `white` | Cards |
| Text Primary | `slate-900` (#0f172a) | Headings |
| Text Secondary | `slate-400` (#94a3b8) | Labels, subtitles |
| Danger | `red-600` (#dc2626) | Delete buttons, negative states |
| Dark | `slate-900` (#0f172a) | Dark buttons, modals |

### Typography
- Headings: font-black (900 weight), tracking-tight
- Labels: font-black, uppercase, tracking-widest, 8-11px
- Body: font-bold (700 weight), 11-13px
- Numbers: tabular-nums (monospace figures)

### Component Patterns
- **Cards**: `rounded-2xl` to `rounded-[32px]`, `border border-slate-100`, `shadow-sm`
- **Buttons**: `rounded-2xl`, uppercase labels, `active:scale-95` feedback
- **Modals**: Bottom-sheet on mobile (`rounded-t-[32px]`), centered on desktop
- **Input fields**: `rounded-2xl`, `bg-slate-50`, `border border-slate-100`
- **Avatars**: `rounded-full`, `border-2 border-white`
- **Status badges**: Pill-shaped, colored background + text

### Animations
- Page transitions: Fade + slide (spring physics, damping: 25, stiffness: 200)
- Modals: Slide up from bottom / scale from center
- List items: Staggered fade-in with 50ms delay
- Button press: Scale down to 0.95

---

## 15. Deep Link / Invite System

### URL Format
```
https://{domain}/?join={projectId}
```

### Flow
1. App reads `?join=` parameter on load
2. If user authenticated and not already in project → open JoinProjectModal
3. If already in project → navigate directly to ProjectRoom
4. After join → clear URL parameter

### Flutter Implementation
Use `uni_links` or `app_links` package for deep linking.
Share link format: `https://{domain}/?join={projectId}` or custom scheme.

---

## 16. Offline Considerations

The web app is fully online (real-time Firestore). For Flutter:
- Enable Firestore offline persistence (default in Flutter)
- Images are Base64 in Firestore docs, so they sync offline
- Consider caching DiceBear avatar URLs

---

## 17. Key Business Logic Functions

### Generate Project/Activity ID
```dart
String generateId() {
  return List.generate(9, (_) {
    const chars = '0123456789abcdefghijklmnopqrstuvwxyz';
    return chars[Random().nextInt(chars.length)];
  }).join().toUpperCase();
}
```

### Format Currency
```dart
String formatCurrency(double amount) {
  return NumberFormat.currency(
    locale: 'id_ID',
    symbol: 'Rp',
    decimalDigits: 0,
  ).format(amount);
}
```

### WhatsApp Message Template (Individual)
```
Halo {name}, ini dari aplikasi *BayarinDulu* 💸

Kamu ada tagihan sebesar *{amount}* untuk kegiatan *{activityTitle}* di project _{projectTitle}_.

*Rincian Pesanan:*
• {itemName} (x{qty}): {share}
...

Bisa transfer ke sini ya:
{paymentMethod}

Terima kasih! 🙏
```

### WhatsApp Summary Template
```
*RINGKASAN: {ACTIVITY_TITLE}*
_Project: {projectTitle}_

*📦 RINCIAN:*
• {itemName}: {price} (Oleh: {payerName})
...

*💰 TOTAL: {totalAmount}*

*👥 REKAP TAGIHAN:*
✅ {name}: +{amount} (Sudah nalangi)
❌ {name}: -{amount} (Belum bayar)
✅ {name}: LUNAS
...

*💳 INFO PEMBAYARAN:*
• {creditorName}: {paymentMethod}
...

_Bagikan ke WhatsApp grup untuk rekapan cepat_
```

---

## 18. Flutter Package Recommendations

```yaml
dependencies:
  firebase_core: ^latest
  firebase_auth: ^latest
  cloud_firestore: ^latest
  google_sign_in: ^latest
  google_generative_ai: ^latest    # Gemini AI
  image_cropper: ^latest           # Image crop
  image_picker: ^latest            # Camera/gallery
  photo_view: ^latest              # Zoom viewer
  cached_network_image: ^latest    # Avatar caching
  flutter_secure_storage: ^latest  # API key storage
  url_launcher: ^latest            # WhatsApp links
  uni_links: ^latest               # Deep links
  intl: ^latest                    # Currency formatting
  fluttertoast: ^latest            # Toast messages
  share_plus: ^latest              # Share functionality
  provider: ^latest                # State management (or riverpod)
```

---

## 19. Migration Checklist

- [ ] Firebase project setup (use SAME project, add Android/iOS app)
- [ ] Auth: Google Sign-In + Email/Password
- [ ] Firestore: Named database connection
- [ ] Data models: All 6 models
- [ ] LoginPage with both auth methods
- [ ] Dashboard with balance cards + project list
- [ ] CreateProjectModal
- [ ] JoinProjectModal with claim/new flow
- [ ] ProjectRoom with activity CRUD
- [ ] ActivityRoom: Item management
- [ ] ActivityRoom: Balance calculation
- [ ] ActivityRoom: Payment proof flow
- [ ] ActivityRoom: Receipt upload
- [ ] ActivityRoom: WhatsApp integration
- [ ] ProfilePage with settings
- [ ] Gemini bill scanner
- [ ] Image crop/resize pipeline
- [ ] Deep link handling
- [ ] Real-time listeners
- [ ] Permission checks
- [ ] All Indonesian UI strings
- [ ] Offline persistence

---

*Dokumen ini mencakup seluruh spesifikasi teknis aplikasi BayarinDulu versi web. Gunakan sebagai referensi utama untuk membangun versi Flutter yang fungsional identik.*
