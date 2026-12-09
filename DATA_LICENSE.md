# 데이터 이용 조건

이 문서는 이 저장소의 데이터 파생물 라이선스와 원자료별 이용 조건을 적습니다. 확인한 조건만 적고, 확인하지 못한 것은 "확인 필요"로 둡니다. 코드는 MIT License(`LICENSE`)입니다.

## 이 저장소의 데이터 파생물

- 대상: `web/data/`, `web/assets/fig/`, `reports/course/`의 공개 집계·그림
- 라이선스: CC BY-NC-SA 4.0(https://creativecommons.org/licenses/by-nc-sa/4.0/)
- 이유: FABDEM V1-2 파생값(상대 고도·경사)이 들어 있고, FABDEM이 CC BY-NC-SA 4.0입니다.
- 이용할 때: 이 저장소와 아래 원자료 출처를 함께 표시합니다. 비상업 목적으로만 쓰고, 고친 결과물은 같은 조건으로 공개합니다.

## 원자료별 조건

### FABDEM V1-2

- 라이선스: CC BY-NC-SA 4.0(비상업)
- 출처: Hawker et al. (2022), Environmental Research Letters 17, 024016
- 자료: https://data.bris.ac.uk/data/dataset/s5hqmjcdj8yo2ibzi9b4ew3sn

### 서울 열린데이터광장

- 서울시 침수흔적도(OA-15636): 이용허락범위 제한 없음(https://data.seoul.go.kr/dataList/OA-15636/S/1/datasetView.do)
- 이용약관(https://data.seoul.go.kr/etc/accessTerms.do)
  - 제11조: 저작자와 출처를 표시하는 조건으로 자유롭게 이용할 수 있습니다.
  - 제10조③: 이용 결과물에 서울특별시 공공데이터를 사용했음을 밝혀야 합니다.
- 표시: 이 저장소의 결과물은 서울특별시 공공데이터(서울 열린데이터광장)를 이용했습니다.
- 서울시 강우량 정보(10분)·강우량계 위치정보(OA-1168), 서울시 주민등록인구(DT201004O020029), 서울시 국민기초생활보장 수급자 통계(DT201004O1100342020): 데이터셋별 이용허락범위는 확인 필요(사이트 이용약관은 위와 같음)

### 배경지도(OpenStreetMap)

- 지도 데이터: © OpenStreetMap contributors. Open Database License(ODbL)이며 고지는 OpenStreetMap 저작권 페이지(https://www.openstreetmap.org/copyright)를 따릅니다.
- 타일 이용: OSMF Tile Usage Policy(https://operations.osmfoundation.org/policies/tiles/)를 따릅니다. 브라우저가 표준 타일을 직접 요청하고, 이 저장소에는 타일을 저장하지 않습니다.
- 표기: 지도 출처란에 "© OpenStreetMap contributors"(저작권 페이지 링크), 화면 바닥글과 README에 "배경지도: © OpenStreetMap contributors"

### 기상청 단기예보·중기예보(공공데이터포털)

- 기상청_단기예보 조회서비스(data.go.kr 15084084, https://www.data.go.kr/data/15084084/openapi.do), 기상청_중기예보 조회서비스(data.go.kr 15059468, https://www.data.go.kr/data/15059468/openapi.do): 공공누리 제1유형(출처표시)
- 이용 방식: 서버 함수(`functions/`)가 예보를 받아 필요한 값(격자별 최대 1시간 강수량과 원문, 4–7일 뒤 강수확률·날씨)만 화면에 넘깁니다. 예보 원자료는 이 저장소에 저장하지 않습니다.
- 표시: 서비스 화면 ⑥-5 "기상청 예보 입력"·화면 바닥글 자료 출처와 README 데이터 출처 표에 "기상청 단기예보·중기예보(공공데이터포털)"를 밝힙니다.

### 확인 필요

- 건축물대장 표제부·층별개요(국토교통부 건축HUB)
- GIS건물통합정보 AL_D010(국토교통부 V-World)
- 행정동 경계(vuski/admdongkor)
- 행정안전부 행정동별 세대원수별 주민등록 세대수(data.go.kr 15097974)
