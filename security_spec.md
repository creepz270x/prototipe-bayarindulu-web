# Security Specification - Bill Splitting App

## Data Invariants
1. A Project must have a `creatorId` that matches the user who created it.
2. An Activity must belong to an existing Project.
3. Access to an Activity (read/write) is derived from the Project's `participantIds`.
4. Only the Project Admin (creatorId) can modify project details, add/edit/delete activities, and toggle settlement status.
5. Users can only join a project if they have the project ID (knowledge of ID acts as invitation).
6. Once a user joins, they are added to `participantIds` and their identity is linked in `participants`.

## The "Dirty Dozen" Payloads

### 1. Spoofing CreatorId
**Action:** Create project with someone else's UID as `creatorId`.
**Result:** PERMISSION_DENIED.

### 2. Unauthorized Project Edit
**Action:** Non-admin trying to change project title.
**Result:** PERMISSION_DENIED.

### 3. Unauthorized Activity Creation
**Action:** Non-member trying to create an activity.
**Result:** PERMISSION_DENIED.

### 4. Member Activity Creation (Anti-Admin Override)
**Action:** Member (not admin) trying to create an activity.
**Result:** PERMISSION_DENIED (per new requirement).

### 5. Hijacking Settlement
**Action:** Member (not admin) trying to add themselves to `settledParticipantIds`.
**Result:** PERMISSION_DENIED (per new requirement).

### 6. Activity Poisoning
**Action:** Admin trying to save activity with a 2MB totalAmount (nonsense value).
**Result:** PERMISSION_DENIED (schema validation).

### 7. Orphaned Activity
**Action:** Create activity for a non-existent projectId.
**Result:** PERMISSION_DENIED.

### 8. Participant Injection
**Action:** Join project but add a second "ghost" user to `participantIds`.
**Result:** PERMISSION_DENIED (partial update strictness).

### 9. Illegal Self-Promotion
**Action:** Member trying to update the project's `creatorId` to themselves.
**Result:** PERMISSION_DENIED.

### 10. Deleting Others' Projects
**Action:** User trying to delete a project they didn't create.
**Result:** PERMISSION_DENIED.

### 11. Reading Private Profile
**Action:** Reading `users/{otherUserId}` profile info.
**Result:** PERMISSION_DENIED (if limited to owner).

### 12. State Skip
**Action:** Creating a project already in 'completed' status without activities.
**Result:** PERMISSION_DENIED.
