# 🐳 Docker Manager

Docker Manager เป็น Web Application สำหรับจัดการ Docker containers, images, volumes, networks และ monitor system resources ผ่าน Browser รองรับระบบ authentication แบบ multi-user พร้อม role-based access control (RBAC) และกำหนด port range ต่อ user

---

## ✨ Features

### 🔐 Authentication & User Management
- **First Setup** — สร้าง superadmin คนแรกเมื่อยังไม่มี user ในระบบ
- **JWT Authentication** — token มีอายุ 24 ชั่วโมง รองรับ auto-logout เมื่อ token หมดอายุ
- **Role-based Access Control**
  - `superadmin` — จัดการทุกอย่างได้ทั้งหมด (containers, images, volumes, networks, users)
  - `user` / `admin` — จัดการได้เฉพาะ resources ของตัวเอง มองเห็นทั้งหมด
- **User Management** (superadmin only) — เพิ่ม/ลบ/แก้ไข user, กำหนด port range, promote/demote role
- **Port Range Assignment** — กำหนดช่วง port ที่ user สามารถ expose ได้ตอน deploy container

### 📦 Container Management
- List, Start, Stop, Restart, Remove containers
- **Deploy Container** — สร้าง container ใหม่พร้อม config:
  - Port mappings, environment variables, volume mounts, networks
  - Permissions: privileged, capAdd/capDrop, securityOpt, user, restartPolicy
  - **Port validation** — backend ตรวจสอบว่า port อยู่ในช่วงที่ user ได้รับอนุญาต
- **Container Logs** — ดู logs (stdout/stderr) แบบ real-time ผ่าน modal
- **Container Exec** — execute command ใน container ที่กำลังรัน (เช่น `ls -la`, `ps aux`)
- **Ownership tracking** — ทุก container ที่ deploy จะถูกติด label `manage-docker.owner=<username>`

### 🖼️ Image Management
- List Docker images ด้วยขนาดที่ human-readable
- **Remove Image** (superadmin only)
- Pull image อัตโนมัติตอน deploy ถ้ายังไม่มี locally

### 💾 Volume Management
- List volumes พร้อม owner badge
- **Create Volume** — สร้าง volume ใหม่พร้อม owner label
- **Remove Volume** — ลบได้เฉพาะ volume ของตัวเอง (หรือ superadmin)

### 🌐 Network Management
- List networks
- **Create Network** — สร้าง network ใหม่ (bridge, host, none, overlay) พร้อม owner label
- **Remove Network** — ลบได้เฉพาะ network ของตัวเอง (หรือ superadmin)

### 📊 System Monitor
- **Real-time Dashboard** — อัปเดตทุก 2 วินาที
  - CPU usage (overall + per-core)
  - RAM usage (total, used, free, percent)
  - **NVIDIA GPU** — utilization, memory, temperature (ผ่าน `nvidia-smi`)
- **System Prune** — ลบ containers, images, networks, volumes ที่ไม่ใช้งานทั้งหมดในครั้งเดียว

---

## 🏗️ Architecture

```
┌─────────────────┐      ┌─────────────────┐      ┌─────────────────┐
│   Browser       │──────▶│   Nginx         │──────▶│  React SPA      │
│  localhost:3002 │      │  (Frontend)     │      │  (TanStack      │
└─────────────────┘      └─────────────────┘      │   Router + Vite)│
                                                  └─────────────────┘
                                                           │
                                                           │ /api/* proxy_pass
                                                           ▼
                                                  ┌─────────────────┐
                                                  │   Go Backend    │
                                                  │  (Gin + Docker  │
                                                  │   SDK + SQLite) │
                                                  └─────────────────┘
                                                           │
                                                           │ Docker Socket
                                                           ▼
                                                  ┌─────────────────┐
                                                  │  Docker Daemon  │
                                                  │  (Host Machine) │
                                                  └─────────────────┘
```

---

## 🛠️ Tech Stack

### Backend
| Technology | Version | Purpose |
|---|---|---|
| Go | 1.24 | Backend language |
| Gin | v1.10 | HTTP web framework |
| Docker SDK | v27.3 | Docker Engine API client |
| JWT (golang-jwt/jwt) | v5 | Authentication |
| bcrypt (golang.org/x/crypto) | — | Password hashing |
| SQLite (modernc.org/sqlite) | v1.34 | User database |
| gopsutil/v4 | v4.26 | System resource monitoring |

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| React | 18.3 | UI framework |
| TanStack Router | v1.91 | Client-side routing |
| TanStack Query | v5.59 | Server state management |
| Tailwind CSS | v3.4 | Styling |
| Vite | v5.4 | Build tool |
| Axios | v1.7 | HTTP client |

### Infrastructure
| Technology | Purpose |
|---|---|
| Docker Compose | Orchestration |
| Nginx | Static file serving + API proxy |

---

## 🚀 Getting Started

### Prerequisites
- Docker & Docker Compose
- Docker Socket ต้องเข้าถึงได้ (สำหรับ Linux: `/var/run/docker.sock`)

### 1. Clone & Run

```bash
git clone <repo-url>
cd manage-docker
docker compose up -d --build
```

### 2. First Setup

เปิด browser ไปที่ `http://localhost:3002`

ระบบจะแสดงหน้า **First Setup** ให้สร้าง superadmin คนแรก (ใช้ได้ครั้งเดียวเท่านั้น)

### 3. Add Users (Superadmin)

Login ด้วย superadmin → ไปที่เมนู **Users** → กด **+ Add User**
- กรอก username, password
- กำหนด **Port Range** (เช่น `8000` - `8005`)
- User ใหม่จะได้ role = `user`
- สามารถ click ที่ role badge เพื่อ promote เป็น `superadmin` ได้

---

## 📁 Project Structure

```
manage-docker/
├── backend/
│   ├── db/
│   │   └── db.go                 # SQLite init + migrations
│   ├── handlers/
│   │   ├── auth.go               # Auth + User CRUD
│   │   ├── docker.go             # Docker SDK handlers
│   │   └── monitor.go            # System stats (CPU/RAM/GPU)
│   ├── middleware/
│   │   └── auth.go               # JWT middleware + role helpers
│   ├── models/
│   │   ├── docker.go             # Container, Image structs
│   │   └── user.go               # User, Request structs
│   ├── main.go                   # Gin server + routes
│   ├── Dockerfile                # golang:1.24-alpine + alpine
│   └── go.mod
│
├── frontend/
│   ├── app/
│   │   ├── components/
│   │   │   ├── ContainerTable.tsx
│   │   │   ├── ImageTable.tsx
│   │   │   └── Navbar.tsx
│   │   ├── routes/
│   │   │   ├── __root.tsx        # Auth guard + layout
│   │   │   ├── index.tsx         # Dashboard
│   │   │   ├── containers.tsx
│   │   │   ├── images.tsx
│   │   │   ├── volumes.tsx
│   │   │   ├── networks.tsx
│   │   │   ├── install.tsx       # Deploy container form
│   │   │   ├── monitor.tsx
│   │   │   ├── users.tsx         # User management
│   │   │   └── login.tsx         # Login + First setup
│   │   ├── utils/
│   │   │   ├── api.ts            # Axios + interceptors
│   │   │   └── auth.ts           # localStorage helpers
│   │   └── router.tsx
│   ├── Dockerfile                # node:22-alpine + nginx:alpine
│   ├── nginx.conf                # Proxy /api → backend
│   └── package.json
│
├── docker-compose.yml
└── README.md
```

---

## 🔌 API Endpoints

### Auth (Public)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/auth/has-users` | เช็คว่ามี user หรือยัง |
| POST | `/api/auth/setup` | สร้าง superadmin คนแรก |
| POST | `/api/auth/login` | Login รับ JWT token |

### Auth (Protected)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/auth/me` | ข้อมูล user ปัจจุบัน |
| POST | `/api/auth/change-password` | เปลี่ยนรหัสผ่าน |

### Users (Superadmin only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/users` | List ทุก user |
| POST | `/api/users` | สร้าง user ใหม่ |
| PATCH | `/api/users/:id` | แก้ไข port range / password / role |
| DELETE | `/api/users/:id` | ลบ user |

### Containers
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/containers` | List containers |
| POST | `/api/containers/:id/start` | Start container |
| POST | `/api/containers/:id/stop` | Stop container |
| POST | `/api/containers/:id/restart` | Restart container |
| GET | `/api/containers/:id/logs` | View logs (`?tail=100`) |
| POST | `/api/containers/:id/exec` | Exec command `{command}` |
| DELETE | `/api/containers/:id` | Remove container |
| POST | `/api/containers/prune` | Prune stopped containers |
| POST | `/api/containers/run` | Deploy new container |

### Images
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/images` | List images |
| DELETE | `/api/images/:id` | Remove image (**superadmin only**) |
| POST | `/api/images/pull` | Pull image |

### Volumes
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/volumes` | List volumes |
| POST | `/api/volumes` | Create volume |
| DELETE | `/api/volumes/:name` | Remove volume (owner only) |

### Networks
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/networks` | List networks |
| POST | `/api/networks` | Create network |
| DELETE | `/api/networks/:id` | Remove network (owner only) |

### System
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/system/info` | Docker engine info |
| GET | `/api/system/stats` | CPU/RAM/GPU stats |
| POST | `/api/system/prune` | Prune everything |

---

## 🔐 Security Model

### Ownership Tracking
ทุก resource ที่ user สร้างจะถูกติด label `manage-docker.owner=<username>` ใน Docker:
- **Containers** — ตอน `ContainerCreate`
- **Volumes** — ตอน `VolumeCreate`
- **Networks** — ตอน `NetworkCreate`

### Permission Matrix
| Action | Superadmin | Owner (User) | Other User |
|---|---|---|---|
| View all containers | ✅ | ✅ | ✅ |
| Start/Stop/Restart container | ✅ | ✅ (own) | ❌ |
| Remove container | ✅ | ✅ (own) | ❌ |
| View logs / exec | ✅ | ✅ (own) | ❌ |
| Create volume/network | ✅ | ✅ | — |
| Remove volume/network | ✅ | ✅ (own) | ❌ |
| Remove image | ✅ | ❌ | ❌ |
| Manage users | ✅ | ❌ | ❌ |
| System prune | ✅ | ❌ | ❌ |

### Port Range Validation
ตอน deploy container backend จะตรวจสอบว่า host port อยู่ในช่วง `port_start` - `port_end` ของ user หรือไม่:
```
POST /api/containers/run
{ "image": "nginx", "ports": { "8001": "80" } }
→ ผ่าน (ถ้า user มี port range 8000-8005)
→ 403 Forbidden "port 8001 is outside your allowed range (8000-8005)"
```

---

## 🐳 Docker Compose

```yaml
services:
  backend:
    build: ./backend
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - backend-data:/data
    networks:
      - manage-docker-net
    # ไม่ expose port ภายนอก

  frontend:
    build: ./frontend
    ports:
      - "3002:3000"
    networks:
      - manage-docker-net
    depends_on:
      - backend

volumes:
  backend-data:

networks:
  manage-docker-net:
```

**สำคัญ**: Backend ไม่ expose port ภายนอก การติดต่อกับ API ผ่าน Nginx proxy (`/api/*` → `http://backend:8080`)

---

## 🖥️ Screenshots

| Page | Description |
|---|---|
| **Dashboard** | Stat cards, container status breakdown, recent containers, quick actions |
| **Containers** | Modern table with status badges, owner labels, action buttons, logs & exec modals |
| **Deploy** | Form with port mappings, env vars, volume mounts, networks, advanced permissions |
| **Volumes/Networks** | List with create form, owner badges, ownership-guarded remove actions |
| **Users** | User CRUD, role toggle, port range inline editing |
| **Monitor** | Real-time CPU/RAM/GPU with progress bars |

---

## 📝 License

MIT

---

## 🙏 Credits

Built with ❤️ using Go, React, Docker SDK, and Tailwind CSS.
