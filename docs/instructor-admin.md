# 강사진 관리자

## 사용 방법

`/admin`(또는 `/admin/`)에서 Cloudflare Access 로그인을 완료하면 등록된 운영자 이메일에 한해 관리 화면을 사용할 수 있습니다. 관리자 내에서 필라테스·성인발레별 강사 추가, 삭제, 순서 변경, 이름·직책·담당 수업·소개·경력 분류와 항목 편집, 사진 업로드, PC/모바일 미리보기, 게시가 가능합니다.

수정 내용은 게시하기를 누를 때까지 브라우저에만 있습니다. 새로 불러오기 또는 페이지 이탈 시 미게시 변경사항을 확인합니다. 게시 시 GitHub의 최신 브랜치가 변경되었으면 충돌로 안내합니다. 사진은 원본 비율을 유지해 WebP로 변환하며 파일 1개당 최대 2MB(업로드 원본 최대 20MB), 한 게시 요청은 최대 20MB입니다. 기존 사진과 반응형 소스는 기존 그대로 재사용합니다. 삭제된 강사의 이전 이미지 파일은 버전 복구를 위해 저장소에 남습니다.

## 데이터와 배포

- `src/data/instructorRoster.json`은 `/instructors` 전용 데이터입니다. 최초 9명의 프로필과 이미지 참조는 기존 데이터에서 가져왔습니다. `/ballet` 등 다른 페이지의 기존 데이터는 별도로 유지합니다.
- 새 사진은 `public/images/instructors/<SHA-256>.webp`에 저장합니다. 게시 요청은 사진과 목록을 하나의 Git tree/commit으로 구성한 뒤 브랜치를 fast-forward 방식으로 갱신합니다. 해당 브랜치의 다른 소스 파일을 수정하지 않습니다.
- 기존 `npm run build`가 새로운 목록을 React prerender HTML에 반영합니다. Cloudflare Pages에서 해당 브랜치의 자동 배포가 성공하면 공개 사이트에서 수정한 내용이 보입니다. 관리자 게시 성공은 저장소 갱신 성공을 의미하며 실제 배포 성공은 Cloudflare 배포 상태로 확인해야 합니다.
- 관리자 페이지는 공개 메뉴와 사이트맵에 추가하지 않고 `noindex, nofollow`를 설정합니다. Pages Functions는 `/admin`과 `/admin/*`에만 적용합니다.

## 최초 운영 설정 (배포 전 1회)

1. Cloudflare Zero Trust Access에서 `kikopilatesballet.co.kr/admin` 및 `/admin/*`를 보호하는 하나의 Self-hosted application을 생성하고, 운영자 이메일만 Allow 정책에 넣습니다. 조직에서 사용하는 인증 방식 또는 이메일 일회용 PIN을 활성화합니다. 다른 공개 경로에 정책을 적용하지 않습니다.
2. Cloudflare Pages의 Production 환경에 아래 값을 등록합니다. Preview 환경에 운영 게시 권한을 부여하지 않습니다.

| 변수 | 값 |
| --- | --- |
| `ACCESS_TEAM_DOMAIN` | `https://<team>.cloudflareaccess.com` |
| `ACCESS_AUD` | Access application의 Audience tag |
| `ADMIN_EMAILS` | 허용 운영자 이메일 (여러 명이면 쉼표로 구분) |
| `GITHUB_BRANCH` | Pages 프로덕션 배포 브랜치 (예: `main`, 실제 연결값 확인) |
| `GITHUB_CONTENT_TOKEN` | GitHub fine-grained token, `unother66-max/kiko-pilates-site` 저장소만 선택, Contents Read and write 권한. Cloudflare Secret으로 등록. |

3. Pages의 Git 연동, 생산 브랜치 자동 배포, 기존 `npm run build` 및 `dist` 출력 설정을 확인합니다. 인증/권한 설정이 없으면 관리자 API는 거부합니다. Pages Functions가 실행되는 환경에서 로그인과 비인가 접근 차단을 확인합니다. 운영자 외부 접근 차단은 Access와 서버의 서명·issuer·audience·만료·이메일 검사로 처리합니다.
4. 게시 시 실제 GitHub 브랜치의 쓰기 권한이 필요합니다. 브랜치 보호 정책을 우회하지 않으며 실패할 경우 화면에서 오류를 안내합니다. 토큰은 브라우저, 소스, 로그에 넣지 않습니다. 자동 배포가 실패하면 Pages 배포 로그에서 확인할 수 있고 이전 배포가 계속 제공됩니다.

공식 문서: [Access 애플리케이션](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/), [JWT 검증](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [Pages Secrets](https://developers.cloudflare.com/pages/functions/bindings/), [Git 연동](https://developers.cloudflare.com/pages/configuration/git-integration/).

## 로컬 검증

`npm run build`, `npm run lint`로 정적 결과를 확인합니다. Vite preview는 Pages Functions/Access를 제공하지 않으므로 관리자 API 연결이 필요한 화면에서는 설정 필요 안내가 표시됩니다. Cloudflare Pages Functions의 컴파일은 `wrangler pages functions build`로 확인할 수 있습니다. 실제 게시를 실행하지 않고 UI/API를 확인하려면 로컬에서 모의 응답을 사용하는 테스트 환경을 사용합니다. 운영 비밀값을 로컬 테스트에 사용할 필요가 없습니다.
