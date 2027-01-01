# Mổ xẻ frontend Kietfolio

Tài liệu này mô tả frontend theo source hiện có trong `apps/frontend`. Đây là bản đọc kiến trúc và cách lần luồng code, không phải kết quả benchmark. Chưa chạy build, test, Lighthouse hay profiling trong lần phân tích này.

## 1. Kết luận nhanh

Frontend hiện là **React SPA viết bằng TypeScript**, build và chạy dev bằng Vite. Source được chia thành các feature như `cinema`, `music`, `auth`, `admin`, `projects`; phía ngoài feature là các phần dùng chung như component, context, hook, service và config.

Mô hình phù hợp nhất để gọi hệ thống hiện tại là:

> **Monorepo + modular monolith ở frontend + feature-oriented organization.**

Nó chưa phải microfrontend. Các khu vực portfolio, cinema, music và admin vẫn nằm trong cùng một ứng dụng React, chung một lần build và chung một `App` gốc. Một số feature lớn được tải trễ bằng `React.lazy`, còn phần portfolio và hiệu ứng Three.js được import tĩnh vào luồng khởi động.

Điểm tốt là đã có chia feature, TypeScript, test, lazy loading và shared types. Điểm yếu chính là ranh giới chưa đều: App tự làm router và điều phối nhiều việc; API được gọi theo nhiều kiểu; một số file đã quá lớn; dependency có cài nhưng không thấy dùng; TypeScript chưa bật `strict`.

## 2. Frontend dùng những gì?

| Phần | Công nghệ | Vai trò |
|---|---|---|
| Ngôn ngữ | TypeScript | JavaScript có type, compile-time checking |
| UI | React 19, JSX trong file `.tsx` | Component, state và render giao diện |
| Dev server/build | Vite | Chạy local, bundle source và chia chunk |
| CSS | Tailwind CSS 4 và CSS thường | Utility class, theme và global styles |
| Animation/3D | GSAP, Three.js | Hiệu ứng chuyển động và scene 3D |
| Media | HLS.js | Phát luồng HLS trong browser |
| Chart | Recharts | Biểu đồ, chủ yếu trong admin |
| Test | Vitest, Testing Library, jsdom | Test unit/component trong môi trường giả lập DOM |
| API | `fetch` và `ApiClient` tự viết | Gọi `/api`, chuẩn hóa một phần response, timeout/cache ở một số luồng |

Các dependency trên được khai báo ở [apps/frontend/package.json](../apps/frontend/package.json). Vite đặt alias `@` cho `src` và alias package shared types; dev server proxy `/api` về backend local tại port 5000 trong [vite.config.ts](../apps/frontend/vite.config.ts).

### TypeScript đang được dùng chặt đến đâu?

TypeScript đã bật một số kiểm tra hữu ích như `noUnusedLocals`, `noUnusedParameters` và `noFallthroughCasesInSwitch`. Nhưng [tsconfig.app.json](../apps/frontend/tsconfig.app.json) hiện không khai báo `strict: true`. Vì vậy không nên hiểu rằng mọi vùng code đã được type-check theo chế độ nghiêm nhất của TypeScript. Với dự án mới, nên bật strict ngay từ đầu; với repo này, bật rồi xử lý lỗi theo từng nhóm sẽ an toàn hơn bật một lần và sửa ẩu.

## 3. Sơ đồ tổ chức hiện tại

```text
Kietfolio monorepo
├── apps/
│   ├── frontend/                 React + TypeScript + Vite
│   │   └── src/
│   │       ├── App.tsx            Ghép app, chọn view, modal và sự kiện toàn cục
│   │       ├── main.tsx           Browser entry point
│   │       ├── features/          Các khu vực nghiệp vụ
│   │       │   ├── auth/
│   │       │   ├── cinema/
│   │       │   ├── music/
│   │       │   ├── entertainment/
│   │       │   ├── admin/
│   │       │   ├── payment/ ...
│   │       ├── components/        UI/layout dùng chung
│   │       ├── context/           Context cấp ứng dụng
│   │       ├── hooks/             Hook dùng chung
│   │       ├── services/          API client, Firebase, logger
│   │       ├── config/ data/ types/ utils/ animations/ three/
│   │       └── test/
│   └── backend/
└── packages/
    └── shared-types/              Type dùng chung giữa app
```

Đây là monorepo npm workspaces: frontend, backend và shared types cùng nằm trong một repository. Monorepo chỉ nói về cách chứa và quản lý code; nó không có nghĩa frontend và backend là một tiến trình.

## 4. Một lượt chạy từ browser đi qua đâu?

1. Browser tải HTML và module entry.
2. [main.tsx](../apps/frontend/src/main.tsx) khởi tạo logger, tạo React root, bật `StrictMode` và bọc toàn bộ ứng dụng trong `ErrorBoundary`.
3. `App` lắp các provider cấp ứng dụng: Language, Auth, Whale Cinematic và Performance.
4. `AppContent` đọc URL ban đầu, chọn `portfolio`, `cinema`, `music` hoặc `admin`.
5. Với portfolio, nó render các section, navigation, hiệu ứng nền và scene 3D.
6. Cinema, music, admin layout và một số modal được dynamic import bằng `React.lazy`; lúc cần browser tải chunk tương ứng và `Suspense` hiển thị trạng thái chờ.
7. Feature gọi service/API, nhận dữ liệu rồi đưa vào hook/context/component để hiển thị.

Vite có chia riêng chunk cho React, Three.js, GSAP, player, chart và icon package. Đây là cấu hình bundle có chủ đích, nhưng **có chunk config không tự chứng minh trang đã nhanh**. Muốn kết luận phải build và đo kích thước chunk, network waterfall và Web Vitals.

## 5. App đang tổ chức theo khái niệm gì?

### 5.1 Feature-first: chia theo việc người dùng làm

Ví dụ `features/cinema` chứa màn cinema, component, context, service, type, dữ liệu và test liên quan. `features/music` có cấu trúc gần giống. Cách này giúp người làm một nghiệp vụ tìm phần lớn code trong cùng khu vực, thay vì phải đi qua các thư mục `components`, `services`, `types` toàn cục.

Đây là lựa chọn tốt cho sản phẩm có nhiều miền nghiệp vụ. `cinema`, `music`, `reading`, `payment`, `auth` là những feature có lý do để phát triển độc lập về logic.

### 5.2 Shared technical layer: dùng chung theo loại kỹ thuật

`components`, `hooks`, `context`, `services`, `utils` chứa phần chia sẻ. Ví dụ API client, logger, UI chung. Cách này tiện khi có code thật sự dùng lại ở nhiều feature.

Ranh giới hiện chưa nhất quán: một feature đặt lời gọi mạng trong `api/`, feature khác đặt trong `services/`; state có cả context chung lẫn context nội bộ feature. Người mới có thể mất thời gian đoán “code này đặt ở đâu?”. Nên thống nhất quy ước, ví dụ mọi lời gọi backend dùng `api/`, còn tích hợp SDK ngoài mới dùng `services/`.

### 5.3 Component composition: ghép UI từ khối nhỏ

React component được ghép theo tầng: component nhỏ → section/feature → app shell. Portfolio có các section như Hero, Projects, Experience, Contact; media có hub riêng. Đây là composition, không phải một trang HTML khổng lồ.

### 5.4 State hiện không có một cơ chế duy nhất

- State ngắn hạn của màn hình: `useState` / `useEffect`.
- State chia sẻ giữa component: React Context.
- View hiện tại: state ở App cộng với hash/query/custom browser event.
- Server data: có nơi dùng `ApiClient`, có nơi gọi `fetch` thẳng.
- Token/session: một số luồng đọc hoặc ghi `localStorage`.

Không phải mọi state đều nên đưa vào global store. Nhưng server state, UI state, form state và URL state nên được phân loại rõ để tránh mỗi feature tự dựng một kiểu.

## 6. Điều hướng và composition: đoạn cần hiểu kỹ nhất

Trong [App.tsx](../apps/frontend/src/App.tsx), `currentView` là union gồm bốn giá trị. App tự đọc `location.hash` hoặc query `view=...`; nó lắng nghe `hashchange` và custom event `kietfolio:navigate-view`; sau đó render branch tương ứng.

### Ưu điểm

- Ít dependency, dễ hiểu khi chỉ có vài view cấp cao.
- Cinema, music và admin được lazy-load.
- Có thể quay về portfolio bằng cách cập nhật hash/state.

### Nhược điểm

- App đang kiêm chọn màn hình, đăng ký global event, quản lý luồng donate/payment, cinematic, modal và ghép toàn bộ portfolio.
- URL routing do dự án tự duy trì. State đổi qua custom event có thể không phản ánh vào URL nếu nơi phát event không đồng bộ hash.
- Quy tắc hash và query đang xử lý riêng; mở rộng nested route, back/forward, route guard và deep link sẽ phải tự thêm logic.
- App import tĩnh các section portfolio và scene 3D. Lazy loading của cinema/music không làm nhẹ phần portfolio ban đầu.

Với quy mô hiện tại, custom navigation có thể chạy được. Với dự án mới có nhiều trang và quyền truy cập, nên dùng router như React Router hoặc TanStack Router: route là nguồn sự thật của URL, layout lồng nhau, lazy route và guard đặt sát route.

## 7. Data/API đang chạy theo những đường nào?

Hiện có ít nhất hai cách gọi API:

1. [ApiClient](../apps/frontend/src/services/api/apiClient.ts): có timeout, in-flight deduplication cho GET, cache memory tùy TTL và invalidate cache đơn giản sau mutation. Các API portfolio như projects, contact, guestbook có dùng nó.
2. Gọi `fetch` trực tiếp: auth, music library và reading progress có luồng riêng; music/reading tự đọc token từ `localStorage` rồi tự gắn `Authorization`.

Điểm bất lợi là mỗi cách có thể khác về timeout, parse lỗi, auth header, retry, cache và telemetry. `ApiClient` cache theo endpoint, không theo user/token. Vì vậy không nên đưa dữ liệu cá nhân có cache TTL vào client này cho đến khi cache key và invalidation được thiết kế theo danh tính người dùng.

`@tanstack/react-query` và `react-hook-form` có trong dependency nhưng không tìm thấy import tương ứng dưới `src`. Đây là một trong hai việc cần quyết định: áp dụng chúng làm chuẩn có chủ đích, hoặc gỡ dependency nếu chưa cần. Tránh để package nằm lại chỉ vì “có thể dùng sau”.

### Luồng nên áp dụng cho một feature mới

```text
Page / component
      ↓ gọi hook
Hook quản lý loading/error/data hoặc form state
      ↓ gọi
Feature API (typed request/response)
      ↓ gọi
Shared HTTP client (base URL, auth, timeout, error mapping)
      ↓
Backend API
```

Kiểu dữ liệu API nên phân biệt DTO từ server với model hiển thị nếu hai dạng không giống nhau. Validate input ở backend vẫn là bắt buộc; type phía frontend chỉ giúp developer, không chặn request giả mạo.

## 8. Authentication và state: nhận xét frontend

Auth được triển khai trong `features/auth`, còn `src/context/AuthContext.tsx` re-export provider để App lấy từ shared context barrel. Luồng auth kết hợp backend API/JWT với tích hợp Firebase và trạng thái browser. Music/reading cũng tự tìm JWT trong `localStorage`.

Điều này tạo coupling: feature biết key token và tự lắp header. Nếu thay cách lưu session, nhiều feature phải sửa. Về bảo mật, JavaScript trên trang có thể đọc localStorage; nếu XSS xảy ra thì token lưu ở đó có thể bị lấy. Thiết kế production thường cân nhắc cookie `HttpOnly`, `Secure`, `SameSite` do backend phát hành, kèm CSRF protection phù hợp. Đây là thay đổi liên quan cả backend và frontend, không thể giải quyết triệt để chỉ bằng đổi component.

Client-side role hoặc ẩn nút admin chỉ phục vụ UX. Backend vẫn phải kiểm tra quyền cho từng API nhạy cảm.

## 9. Hiệu năng: cái gì đã có và cái gì chưa chứng minh?

### Đã thấy trong code

- Lazy import cho cinema, music, admin layout, chatbot và một số modal.
- Manual chunk cho một số dependency nặng.
- Có Performance context/badge và reduced-motion check cho intro.
- Có cache GET và gộp request đồng thời trong `ApiClient`.

### Rủi ro/cơ hội tối ưu

- `OceanWhaleScene`, particle field và các section portfolio được import tĩnh; cần đo tác động lên initial JS và thời gian main thread.
- Một số file logic rất lớn: `officialMovieService.ts` khoảng 2,648 dòng; `musicCatalog.ts` 1,799; `MusicTheaterContext.tsx` 1,063; `OceanWhaleScene.tsx` 821; `CinemaVideoPlayer.tsx` 734. Dài không tự động đồng nghĩa chậm, nhưng làm review, test và sửa lỗi khó hơn.
- Context chứa state lớn có thể render lại nhiều consumer. Cần React Profiler trước khi tối ưu; nếu chứng minh có rerender rộng thì chia context theo state/action hoặc dùng selector/store phù hợp.
- Catalog dữ liệu tĩnh lớn có thể làm chunk to nếu được import vào route đầu. Nếu chỉ tải trong route lazy thì ảnh hưởng khác. Phải xem output build thay vì đoán từ số dòng.
- Gọi `fetch` song song với `ApiClient` khiến timeout, cache và xử lý lỗi không đồng nhất.

### Đo trước khi sửa

1. Chạy production build, lưu danh sách chunk và kích thước gzip/brotli.
2. Dùng browser Performance/Lighthouse trên desktop và mobile để xem LCP, INP, CLS, long task và tài nguyên chặn render.
3. Mở cinema/music lần đầu, đo thời gian tải route và media; theo dõi request trùng.
4. Dùng React Profiler khi thao tác playlist, tìm phim và admin để xác định render thừa.
5. Chỉ sau khi có số liệu mới tách chunk, memo hóa hoặc đổi cách tải dữ liệu.

Không nên bọc mọi component trong `memo` hoặc lazy-load mọi file: chúng cũng thêm độ phức tạp và có thể không cải thiện trải nghiệm.

## 10. Test hiện có nói được điều gì?

Frontend dùng Vitest với `jsdom`, Testing Library và test được đặt ở cả cạnh feature lẫn `src/test`. Có test cho API client, auth context, cinema, music, payment, navigation và component.

Cấu hình hiện không cho thấy Playwright/Cypress; do đó test React trong jsdom không tương đương kiểm thử browser thật. Nó không tự chứng minh layout responsive, keyboard flow, video playback thật, network qua Vercel hay Web Vitals. Nên giữ unit/component test nhanh và thêm một bộ E2E browser nhỏ cho các journey trọng yếu khi cần xác nhận production behavior.

## 11. Form kiến trúc nên dùng cho dự án frontend tiếp theo

Đây là form tham khảo cho một SPA vừa/lớn. Không cần tạo thư mục rỗng nếu feature chưa có nghiệp vụ đó.

```text
src/
├── app/
│   ├── App.tsx                 # lắp router và app shell
│   ├── router.tsx              # route, layout, lazy loading, guard
│   └── providers.tsx           # provider cấp toàn app
├── routes/                     # route-level page composition
├── features/
│   ├── auth/
│   │   ├── api/                # request/response của auth
│   │   ├── model/              # types, state, validation
│   │   ├── hooks/
│   │   ├── ui/
│   │   ├── index.ts            # public interface của feature
│   │   └── *.test.ts(x)
│   ├── cinema/
│   ├── music/
│   └── ...
├── shared/
│   ├── api/                    # HTTP client, errors, auth transport
│   ├── ui/                     # button, dialog, field, loading state
│   ├── hooks/
│   ├── lib/                    # hàm thuần dùng chung
│   └── config/
├── assets/
└── test/
```

### Luật phụ thuộc

- `app` có thể ghép route và feature; feature không import ngược `app`.
- Feature gọi API qua `shared/api`, nhưng business mapping nằm trong feature của nó.
- Feature A không đọc thẳng file nội bộ của feature B; nếu cần giao tiếp, dùng public export hoặc một abstraction dùng chung có lý do.
- Shared chỉ nhận code thật sự dùng lại. Đừng chuyển mọi thứ vào `shared` cho “trông sạch”.
- Route quyết định URL, layout và quyền truy cập; component không tự đoán route toàn cục bằng `window`.
- Server state, client UI state, form state và URL state có quy ước riêng.

## 12. Checklist để bắt đầu một feature theo form

1. **Viết nghiệp vụ**: người dùng làm gì, dữ liệu vào/ra là gì, quyền nào cần.
2. **Xác định owner của dữ liệu**: URL, backend/server state, form state hay UI state.
3. **Thiết kế type/DTO và API contract** trước khi làm component.
4. **Tạo feature folder**; giữ API, model, hook, UI và test cạnh nhau.
5. **Đi qua shared HTTP client**; chuẩn hóa error/loading/timeout và auth.
6. **Tạo route/page composition**; lazy-load nếu feature nặng hoặc không phải luồng đầu tiên.
7. **Viết test cho rule nghiệp vụ và trạng thái lỗi**, không chỉ test render tiêu đề.
8. **Kiểm tra accessibility**: keyboard, label, focus, loading/error, reduced motion.
9. **Đo hiệu năng** khi có đường đi người dùng thực tế; không tối ưu dựa trên cảm giác.
10. **Review boundary**: feature có import file nội bộ của nhau không? Có code trùng không? Có package thừa không?

## 13. Đánh giá thẳng

### Nên giữ

- Feature-first làm xương sống.
- Component composition của React.
- Dynamic import cho các khu vực nặng và ít được mở.
- Shared type package giữa frontend/backend.
- Test colocated với feature.

### Nên sửa dần

1. Bật TypeScript strict và dọn lỗi có kiểm soát.
2. Chốt router và chuyển lựa chọn view khỏi logic tự viết trong App.
3. Chuẩn hóa một HTTP client, auth header, error shape, timeout và cache policy.
4. Quyết định dùng hay gỡ React Query/React Hook Form.
5. Tách các file siêu lớn theo trách nhiệm nghiệp vụ, không tách cơ học theo số dòng.
6. Đưa provider/modal/event wiring ra khỏi App thành app shell hoặc controller nhỏ.
7. Đánh giá session transport với backend; tránh để từng feature đọc token storage trực tiếp.
8. Bổ sung browser E2E cho đăng nhập, thanh toán sandbox, playlist và reading progress nếu đó là journey cần cam kết.

### Chưa thể kết luận bằng việc đọc source

- LCP/INP/CLS và tốc độ thật trên thiết bị yếu.
- Bundle size sau minify/gzip.
- Rerender hoặc memory leak khi chạy lâu.
- Tính ổn định của phát video/nhạc trên browser/device cụ thể.
- Tình trạng pass hiện tại của test/build.

Muốn kết luận các mục này cần chạy build/test và đo trên môi trường cô lập. Không nên ghi “đã tối ưu” khi chưa có số trước/sau.

## 14. Cách lần code để học một nghiệp vụ

Khi muốn hiểu một màn, lần theo thứ tự sau:

```text
route hoặc App
  → page/hub
    → component người dùng nhìn thấy
      → hook (hành động và state)
        → API/service (dữ liệu đi đâu)
          → type/DTO (hợp đồng dữ liệu)
            → backend endpoint/database (nếu cần hiểu end-to-end)
```

Ví dụ playlist: bắt đầu từ Music hub → UI thư viện/playlist → hook/context quản lý action → music API service → DTO/types → endpoint backend → Prisma model. Đọc theo luồng này sẽ giúp hiểu nghiệp vụ trước, rồi mới hiểu từng thư mục.

## Tài liệu source đã đối chiếu

- [App.tsx](../apps/frontend/src/App.tsx)
- [main.tsx](../apps/frontend/src/main.tsx)
- [vite.config.ts](../apps/frontend/vite.config.ts)
- [tsconfig.app.json](../apps/frontend/tsconfig.app.json)
- [ApiClient](../apps/frontend/src/services/api/apiClient.ts)
- [AuthContext](../apps/frontend/src/features/auth/context/AuthContext.tsx)
- [Music library API](../apps/frontend/src/features/music/services/musicLibraryApi.ts)
- [Reading progress API](../apps/frontend/src/features/entertainment/services/readingProgressApi.ts)
