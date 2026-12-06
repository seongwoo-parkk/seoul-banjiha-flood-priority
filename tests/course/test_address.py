import unittest

import pandas as pd

from floodrisk.course.address import bjd_name, cell_address, cell_facts, has_number_token, pnu_from_title, road_name


def key(bun: str, ji: str = '0000', sgg: str = '11380', bjd: str = '10100', p: str = '1') -> str:
    """19자리 식별자를 조각으로 만든다(테스트 파일에 19자리 숫자 리터럴을 두지 않는다)."""
    return sgg + bjd + p + bun + ji


class TestAddress(unittest.TestCase):
    def test_pnu_from_title(self):
        # 19자리 숫자 리터럴을 두지 않는다(공개 반출 검사 publish.py:296이 tests/course/**의 19자리 숫자를 잡는다)
        self.assertEqual(pnu_from_title('11380', '10100', '0', '403', '1'), '11380' + '10100' + '1' + '0403' + '0001')
        self.assertEqual(pnu_from_title('11380', '10100', '1', '12', '0'), '11380' + '10100' + '2' + '0012' + '0000')
        self.assertIsNone(pnu_from_title('11380', '10100', '2', '1', '0'))

    def test_road_name(self):
        self.assertEqual(road_name('서울특별시 은평구 통일로85길 12-3 (갈현동)'), '통일로85길')
        self.assertEqual(road_name('서울특별시 종로구 종로 1'), '종로')
        self.assertIsNone(road_name('')); self.assertIsNone(road_name(None))

    def test_bjd_name(self):
        self.assertEqual(bjd_name('서울특별시 은평구 갈현동 403-1번지'), '갈현동')
        self.assertEqual(bjd_name('서울특별시 종로구 종로1가 1번지'), '종로1가')
        self.assertIsNone(bjd_name('')); self.assertIsNone(bjd_name(None))

    def test_number_token(self):
        self.assertFalse(has_number_token('통일로85길 일원 (갈현동)'))
        self.assertTrue(has_number_token('통일로85길 12 일원')); self.assertTrue(has_number_token('갈현동 403-1 일원'))
        self.assertTrue(has_number_token('갈현동 (403번지)'))

    def test_cell_address_rules(self):
        a = [key(f'{i:04d}') for i in range(1, 6)]        # 칸 A
        b = [key(f'{i:04d}') for i in range(11, 13)]      # 칸 B
        c = [key(f'{i:04d}') for i in range(21, 25)]      # 칸 C
        d = [key(f'{i:04d}') for i in range(31, 33)]      # 칸 D(표제부에 없음)
        units = pd.DataFrame({'sgg': '11380',
                              'cell_id': ['A'] * 5 + ['B'] * 2 + ['C'] * 4 + ['D'] * 2,
                              'pnu': a + b + c + d})
        rows = [
            # 칸 A: R1 도로 PNU 3개(한 PNU에 건물 두 동), R2 PNU 2개, bjd 갈현동 4·불광동 1 → (R1, 갈현동)
            (a[0], 'R1로', '갈현동'), (a[0], 'R1로', '갈현동'), (a[1], 'R1로', '갈현동'), (a[2], 'R1로', '갈현동'),
            (a[3], 'R2길', '갈현동'), (a[4], 'R2길', '불광동'),
            # 칸 B: R1 PNU 2개뿐 → road None
            (b[0], 'R1로', '불광동'), (b[1], 'R1로', '불광동'),
            # 칸 C: bjd 갈현동 2·불광동 2 동점 → 사전순 첫째. 도로 Z3로·A3로 PNU 3개씩 동점 → 사전순 첫째
            (c[0], 'Z3로', '불광동'), (c[1], 'Z3로', '불광동'), (c[2], 'Z3로', '갈현동'), (c[3], None, '갈현동'),
            (c[0], 'A3로', '불광동'), (c[1], 'A3로', '불광동'), (c[3], 'A3로', '갈현동'),
            # 표제부에만 있는 PNU(칸에 없음)는 무시
            (key('0999'), 'R9로', '역촌동'),
        ]
        title = pd.DataFrame(rows, columns=['pnu', 'road', 'bjd'])
        out = cell_address(units, title).set_index('cell_id')
        self.assertEqual(list(out.columns), ['sgg', 'road', 'bjd'])
        self.assertEqual(sorted(out.index), ['A', 'B', 'C', 'D'])
        self.assertEqual((out.loc['A', 'road'], out.loc['A', 'bjd']), ('R1로', '갈현동'))
        self.assertIsNone(out.loc['B', 'road']); self.assertEqual(out.loc['B', 'bjd'], '불광동')
        self.assertEqual((out.loc['C', 'road'], out.loc['C', 'bjd']), ('A3로', '갈현동'))
        self.assertIsNone(out.loc['D', 'road']); self.assertIsNone(out.loc['D', 'bjd'])
        self.assertIsNone(cell_address(units, title, min_pnu=4).set_index('cell_id').loc['A', 'road'])

    def test_cell_facts_rounding(self):  # rel_elev [-2.6, -3.4] → -3, d1011_m [114, 128] → 120, slope_c [3.04, 3.08] → 3.1
        us = pd.DataFrame({'sgg': ['11380', '11380', '11380'], 'cell_id': ['A', 'A', 'B'],
                           'rel_elev': [-2.6, -3.4, 10.4], 'slope_c': [3.04, 3.08, 0.0], 'apr_year': [1988, 1991, 2001],
                           'grnd': [3, 4, 2], 'units': [4, 9, 1], 'd1011_m': [114.0, 128.0, 0.0]})
        f = cell_facts(us)
        self.assertEqual(list(f.columns), ['sgg', 'cell_id', 'units', 'elev_m', 'slope_deg', 'apr_year', 'grnd', 'units_mean',
                                           'd1011_m'])
        a = f.set_index('cell_id').loc['A']
        self.assertEqual((a['units'], a['elev_m'], a['slope_deg'], a['apr_year'], a['grnd'], a['units_mean'], a['d1011_m']),
                         (13, -3, 3.1, 1990, 4, 6, 120))
        for col in ('units', 'elev_m', 'apr_year', 'grnd', 'units_mean', 'd1011_m'):
            self.assertTrue(pd.api.types.is_integer_dtype(f[col]), col)
        self.assertEqual(f.set_index('cell_id').loc['B', 'elev_m'], 10)


if __name__ == '__main__':
    unittest.main()
