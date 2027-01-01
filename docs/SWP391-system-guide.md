# Kietfolio: Hướng dẫn mổ xẻ hệ thống cho SWP391

Tài liệu này mô tả code hiện tại trong repository, không xem README cũ là nguồn sự thật duy nhất. Mục tiêu là giúp trình bày nghiệp vụ, kiến trúc, dữ liệu và luồng xử lý trong môn SWP391.

## 1. Hệ thống làm gì?

Kietfolio là một web app có hai nhóm trải nghiệm:

1. **Portfolio cá nhân:** giới thiệu, kinh nghiệm, kỹ năng, dự án, guestbook, liên hệ và thanh toán ủng hộ/VIP.
2. **Khu giải trí:** xem danh mục phim, nghe nhạc, tạo playlist, đọc truyện và lưu tiến độ đọc.

Ngoài người xem thông thường, hệ thống có tài khoản người dùng và khu quản trị. Admin quản lý phim, tập phim, taxonomy, banner, người dùng, cấu hình và báo cáo. Các tích hợp quan trọng gồm PostgreSQL, Firebase identity, VNPay, nguồn metadata phim và catalog nhạc/truyện bên ngoài.

## 2. Sơ đồ kiến trúc

```text
Browser
  └─ React 19 + TypeScript + Vite
       ├─ Portfolio sections / Cinema / Music / Reading / Admin
       ├─ Context: auth, language, performance, whale cinematic
       ├─ API clients + local IndexedDB for imported audio
       └─ HTTPS requests
            ↓
       Vercel routing: static assets + /api function
       hoặc Docker: Caddy → Nginx frontend / Express backend
            ↓
       Express + TypeScript
       ├─ Middlewares: security, validation, auth, rate limit, errors
       ├─ Routes → controllers/services
       ├─ Prisma và một số module dùng pg pool
       └─ PostgreSQL (Vercel managed DB hoặc Compose PostgreSQL)
```

### Các thư mục chính

| Đường dẫn | Vai trò |
|---|---|
| `apps/frontend/src/features/` | UI và logic theo feature: portfolio, auth, cinema, music, admin, payment… |
| `apps/frontend/src/components/` | Thành phần dùng chung như layout, nút, loader, error boundary |
| `apps/frontend/src/context/` | Trạng thái toàn app: đăng nhập, ngôn ngữ, hiệu ứng cá voi, hiệu năng |
| `apps/frontend/src/services/` | API client và tích hợp frontend |
| `apps/backend/src/routes/` | Khai báo HTTP method và URL |
| `apps/backend/src/controllers/`, `modules/` | Điều phối request/response và nghiệp vụ theo module |
| `apps/backend/src/services/` | Nghiệp vụ tái sử dụng, tích hợp VNPay và đồng bộ phim |
| `apps/backend/src/middlewares/` | Xác thực, phân quyền, validation, CSRF, giới hạn tải, lỗi |
| `apps/backend/prisma/schema.prisma` | Mô hình dữ liệu ứng dụng hiện hành |
| `apps/backend/prisma/migrations/` | Lịch sử thay đổi schema có thể triển khai |
| `packages/shared-types/` | Hợp đồng TypeScript dùng chung giữa app và API |
| `api/index.ts` | Adapter đưa Express lên Vercel Function; bootstrap admin rồi chuyển request vào Express |
| `docker-compose.yml`, `infra/` | Chạy database, backend, frontend và reverse proxy bằng Docker |
| `docs/audit/` | Báo cáo audit/revalidation; xem ngày báo cáo vì một số tài liệu cũ đã lỗi thời |

## 3. Frontend chạy ra sao?

`apps/frontend/src/main.tsx` tạo React root, bật `StrictMode`, đặt `ErrorBoundary` bên ngoài `App`, rồi khởi động client error logging. `App.tsx` bọc app bằng các Provider và chọn màn hình portfolio, cinema, music hoặc admin dựa trên hash/query và event điều hướng.

Các màn hình lớn được `lazy()` tải khi cần. Điều này giảm JS ban đầu của portfolio, đặc biệt vì cinema, music, admin và các modal có nhiều UI/animation. Các feature thường có component, hook, context, service, type và test riêng. Đó là cách tổ chức theo feature, giúp tìm logic cùng một nghiệp vụ ở gần nhau.

UI không quyết định quyền bảo mật. Ẩn nút admin chỉ cải thiện trải nghiệm; backend vẫn phải xác thực session/token và kiểm tra permission trước khi thay đổi dữ liệu.

## 4. Backend nhận và xử lý request ra sao?

`api/index.ts` là entrypoint khi chạy Vercel. Nó khởi tạo admin bootstrap một lần trong isolate, sau đó gọi Express app. Khi chạy Docker/local, `apps/backend/src/server.ts` khởi động HTTP server riêng.

Trong `apps/backend/src/app.ts`, request đi qua các bước chính: bảo vệ overload → nén response → gắn request ID → Helmet/CORS/cookie parser → parse JSON/form → rate limit → idempotency middleware → router `/api` → 404/error handler.

Router tổng (`routes/index.ts`) nối `/auth`, `/admin`, `/movies`, `/music`, `/reading`, `/payment`, `/projects`, `/guestbook`, `/contact`, `/health` và các module khác. Route xác định URL và middleware; controller xử lý HTTP; service gom nghiệp vụ/tích hợp; lớp data access đọc ghi PostgreSQL.

## 5. Các nghiệp vụ tiêu biểu

### Đăng ký và đăng nhập

1. Frontend gửi thông tin tới `/api/auth/register` hoặc `/api/auth/login`.
2. Route áp rate limiter và Zod validation.
3. Auth service/controller kiểm tra tài khoản, hash/verify password bằng bcrypt, lưu hoặc đọc user.
4. API trả JWT cho luồng người dùng thường; frontend giữ trạng thái đăng nhập và gửi Bearer token ở API cần bảo vệ.
5. Luồng admin có session cookie HttpOnly riêng. Logout/thu hồi session dùng CSRF guard.
6. Middleware kiểm tra identity/role/permission ở backend trước khi cho phép thao tác.

Trong code có cả role đơn trên `User` và bảng RBAC `Role`, `Permission`, `UserRole`, `RolePermission`. Một số admin route dùng session permission chi tiết; route user thường dùng JWT/role. Khi thuyết trình, cần phân biệt authentication (anh là ai?) với authorization (anh được làm gì?).

### Xem phim

1. Cinema UI gọi `GET /api/movies` với trang, giới hạn, từ khóa, thể loại hoặc loại nội dung.
2. Backend chỉ trả phim published chưa soft-delete, include genre/category và phân trang.
3. `GET /api/movies/:slug` trả thông tin phim, episode và source.
4. UI dựng card/detail/player; nguồn stream là URL/provider reference trong dữ liệu, không phải backend tự lưu file video.
5. Admin quản lý phim/tập qua các admin routes; đồng bộ phim lấy metadata từ provider và ghi về database.

Nếu PostgreSQL không truy cập được, movie endpoint có fallback catalog trong bộ nhớ. Fallback giúp trang có thể phản hồi nhưng dữ liệu không phải nguồn bền vững và không thay thế database production.

### Playlist nhạc

1. Người dùng đăng nhập; `/api/music` yêu cầu JWT.
2. Frontend `musicLibraryApi` đồng bộ playlist với `/api/music/playlists`.
3. Playlist có `ownerId`; mọi đọc/sửa/xóa đều lọc theo user hiện tại.
4. Track nhận diện theo cặp provider + providerTrackId; playlist-track là bảng nối có vị trí phát.
5. Thêm bài và đổi thứ tự dùng transaction để các cập nhật liên quan đi cùng nhau.

Metadata playlist và tham chiếu track được lưu PostgreSQL. File audio người dùng import và một phần thư viện cục bộ vẫn ở IndexedDB của browser; chúng không tự đồng bộ sang thiết bị khác.

### Truyện và tiến độ đọc

1. Giao diện truyện hiện có catalog/reader và service `readingProgressApi`.
2. API `/api/reading` yêu cầu Bearer token.
3. Với truyện ngoài, tiến độ được upsert theo user + provider + story key.
4. Với truyện nội bộ, API tìm story published, xác minh chapter thuộc đúng story, rồi upsert progress theo user + story.
5. `GET /progress` gộp tiến độ nội bộ và ngoài; DELETE xóa tiến độ theo chủ sở hữu.

Ràng buộc story/chapter trong schema và kiểm tra ở API tránh lưu chapter của truyện A vào tiến độ truyện B. Không đồng nhất “có schema/API” với “đã có đầy đủ CMS/admin cho truyện”: phạm vi route quản trị hiện tập trung nhiều hơn vào cinema/taxonomy/user/system.

### Thanh toán VNPay

1. Frontend gửi yêu cầu tạo thanh toán, không tự ký hash.
2. Backend tính số tiền/nghiệp vụ, tạo order pending trong DB và ký URL bằng secret phía server.
3. Người dùng được chuyển tới VNPay.
4. Return URL phục vụ trải nghiệm quay về; IPN là callback server-to-server để xác minh chữ ký, order và amount rồi cập nhật trạng thái.
5. VIP entitlement phải được gắn từ kết quả đã xác thực ở backend, không dựa vào query string trình duyệt.

Trong SWP391 nên trình bày các trạng thái order (pending/success/failed), callback có thể gửi lặp, chữ ký HMAC, kiểm tra amount và idempotency. Không chạy thanh toán thật trong demo nếu chưa được phép.

## 6. Database và quan hệ cốt lõi

Schema là PostgreSQL quan hệ, Prisma làm ORM và migration authority.

- **User – Session/Payment/Playlist/ReadingProgress:** một user có nhiều session, payment, playlist và tiến độ; dữ liệu cá nhân phải lọc theo user ID đã xác thực.
- **Movie – Genre/Category:** quan hệ nhiều-nhiều qua `MovieGenre` và `MovieCategory`.
- **Movie – Season/Episode – EpisodeSource:** phim/series chứa tập; tập có nguồn playback.
- **MusicPlaylist – MusicPlaylistTrack – MusicTrack:** quan hệ playlist/bài hát nhiều-nhiều, bảng nối có `position`.
- **Story – StoryChapter – ReadingProgress:** truyện có chương; tiến độ gắn user và truyện, chapter là vị trí đọc hiện tại.
- **Payment:** order ID duy nhất, amount/status/provider transaction number; dùng để đối soát thanh toán.
- **AuditLog/TrafficEvent/SystemSetting:** kiểm toán, telemetry và cấu hình.

Foreign key, unique key, index và transaction bảo vệ tính nhất quán. Soft delete ở movie/story giữ lịch sử thay vì xóa vật lý ngay. Không nên dùng `prisma db push` cho production migration; luồng chuẩn là tạo migration, review SQL và chạy `prisma migrate deploy`.

## 7. Triển khai

### Vercel

Vercel phục vụ static Vite build tại `apps/frontend/dist`; rewrite `/api/*` tới `api/index.ts`. Node runtime là Node 24, database managed được kết nối qua env. Function là serverless: instance có thể cold start, bộ nhớ process có thể biến mất và nhiều instance không chia sẻ cache/rate-limit state. Migration nên chạy trong deployment pipeline/job có kiểm soát, không dựa vào mỗi request.

### Docker/Compose

Compose mô tả PostgreSQL, one-shot `backend-migrate`, backend, frontend/Nginx và Caddy. Database có named volume; backend chờ DB health và migration hoàn tất; Caddy đảm nhiệm TLS/reverse proxy. Đây là đường chạy phù hợp nếu muốn kiểm soát host, mạng, volume, backup và lịch tác vụ.

Hai kiểu triển khai dùng chung code nghiệp vụ nhưng khác lifecycle, network, secrets và khả năng lưu trữ. `.env`/Vercel env chứa bí mật; giá trị `VITE_*` được nhúng vào bundle trình duyệt và không được coi là secret.

## 8. Test và chất lượng

Frontend dùng Vitest + Testing Library/jsdom; backend dùng Vitest cho middleware, nghiệp vụ, callback và API theo cấu hình test. Các test tên `E2E` trong repo không đồng nghĩa đã chạy trình duyệt thật; muốn chứng minh user journey cần Playwright/browser và môi trường test cô lập.

Các lệnh chính:

```bash
npm test
npm run lint
npm run build
npm --prefix apps/backend run prisma:generate
npx prisma validate --schema apps/backend/prisma/schema.prisma
```

Các test DB cần database test sạch/fixture độc lập. Không chạy test phá hủy trên production.

## 9. Điểm cần nói trung thực khi bảo vệ SWP391

1. Đây là monorepo, không phải microservices: frontend/backend deploy được riêng nhưng code ở cùng repository.
2. Backend còn hai cách truy cập DB (`pg` và Prisma). Prisma quản lý schema/migrations; cần tránh tạo hai nguồn schema.
3. Cache/rate-limit/idempotency/scheduler dùng memory ở một số chỗ; điều đó không tạo bảo đảm toàn cụm trên serverless.
4. Nhạc lưu audio import ở browser local storage; DB lưu metadata playlist/track reference.
5. API metadata/stream bên ngoài chịu độ sẵn sàng, licensing và điều khoản provider; Kietfolio không nên tuyên bố sở hữu nội dung.
6. Có schema tiến độ đọc nhưng độ hoàn thiện UI/CMS cho truyện khác với cinema; hãy mô tả chính xác phần đã demo.
7. `docs/audit/` gồm báo cáo theo nhiều mốc. Dùng `revalidation-2026-12-24.md` cho trạng thái mới hơn, không lấy số liệu baseline cũ làm kết quả hiện tại.

## 10. Cách trình bày trong buổi bảo vệ

Thứ tự 5–7 phút gợi ý: (1) vấn đề và đối tượng người dùng; (2) phạm vi use case; (3) kiến trúc 3 lớp; (4) mô hình dữ liệu và quan hệ; (5) demo một luồng end-to-end như login → tạo playlist → lưu DB; (6) bảo mật/RBAC và test; (7) giới hạn hiện tại và hướng mở rộng.

Khi trả lời “vì sao thiết kế thế này”, gắn lựa chọn với yêu cầu: feature folders để chia trách nhiệm; API backend để bảo vệ secret và enforce ownership; relational DB để đảm bảo quan hệ/tính nhất quán; migration để version hóa schema; lazy loading vì 3D/player nặng; transaction để tránh dữ liệu dở dang.
