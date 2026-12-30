import { expect, it } from 'vite-plus/test'
import { initialInput } from './engine/input'
import { readScene, sceneLink, type Scene } from './sceneLink'

it('サブパスとシード 0 を含む場面を再現し、無関係なパラメーターは除く', () => {
  const scene: Scene = {
    selected: ['cocktail', 'radix', 'binary-insertion'],
    input: { size: 48, order: 'few', seed: 0 },
    step: 75,
    speed: 0.25,
  }
  const url = new URL(sceneLink('https://example.com/sort-examles/?debug=yes#extra', scene))
  expect(url.pathname).toBe('/sort-examles/')
  expect(url.search).not.toContain('debug')
  expect(url.hash).toBe('')
  expect(readScene(url.search)).toEqual(scene)
})

it('無効な値を既定値に戻し、選択は登録済みの重複しない6種までに絞る', () => {
  expect(readScene('?sort=constructor&step=-1&size=1e10&order=__proto__&seed=-6&speed=0')).toEqual({
    selected: ['quick'],
    input: initialInput,
    step: 0,
    speed: 1,
  })
  expect(
    readScene('?sort=heap,heap,none,quick,bubble,radix,merge,shell,selection').selected,
  ).toEqual(['heap', 'quick', 'bubble', 'radix', 'merge', 'shell'])
})
