import { useEffect, useMemo, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'

type Star = {
  x: number
  y: number
  size: number
  opacity: number
  tint: string
  twinkle: number
  delay: number
}

/** Small deterministic random generator, so the sky is the same every visit. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeSky(count: number, nearWord: number): Star[] {
  const rand = mulberry32(1209)
  const stars: Star[] = []
  while (stars.length < count + nearWord) {
    const x = rand() * 100
    const y = stars.length < count ? Math.pow(rand(), 1.6) * 68 : 31 + rand() * 25
    // Keep the wordmark area clear
    if (y > 38 && y < 50 && x > 6 && x < 94) continue
    const r = rand()
    const size = r < 0.72 ? 1.5 : r < 0.95 ? 2 : 2.5
    const fade = 1 - Math.max(0, (y - 40) / 30)
    const tintRoll = rand()
    stars.push({
      x,
      y,
      size,
      opacity: (0.18 + rand() * 0.42) * fade,
      tint: tintRoll < 0.78 ? '#eef5fc' : tintRoll < 0.94 ? '#cfe0ff' : '#ffe8d4',
      twinkle: rand() < 0.35 ? 3500 + rand() * 4000 : 0,
      delay: rand() * 4000,
    })
  }
  return stars
}

function TwinklingStar({ star }: { star: Star }) {
  const anim = useRef(new Animated.Value(star.opacity)).current

  useEffect(() => {
    if (!star.twinkle) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(star.delay),
        Animated.timing(anim, {
          toValue: star.opacity * 0.3,
          duration: star.twinkle / 2,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: Math.min(1, star.opacity * 1.25),
          duration: star.twinkle / 2,
          useNativeDriver: true,
        }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [anim, star.delay, star.opacity, star.twinkle])

  return (
    <Animated.View
      style={[
        styles.star,
        {
          left: `${star.x}%`,
          top: `${star.y}%`,
          width: star.size,
          height: star.size,
          borderRadius: star.size / 2,
          backgroundColor: star.tint,
          opacity: anim,
        },
      ]}
    />
  )
}

/** Faint stars for the opening sky. Purely decorative. */
export function Starfield({ count = 58, nearWord = 14 }: { count?: number; nearWord?: number }) {
  const stars = useMemo(() => makeSky(count, nearWord), [count, nearWord])
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {stars.map((s, i) =>
        s.twinkle ? (
          <TwinklingStar key={i} star={s} />
        ) : (
          <View
            key={i}
            style={[
              styles.star,
              {
                left: `${s.x}%`,
                top: `${s.y}%`,
                width: s.size,
                height: s.size,
                borderRadius: s.size / 2,
                backgroundColor: s.tint,
                opacity: s.opacity,
              },
            ]}
          />
        ),
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  star: {
    position: 'absolute',
  },
})
