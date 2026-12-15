import { LinearGradient as ExpoLinearGradient } from 'expo-linear-gradient'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg'
import { hapticLight } from '../lib/haptics'
import { seeded, skyFor } from '../lib/sky'
import { formatMinutes } from '../lib/tracker'
import { colors, fonts } from '../theme'

const W = 200
const H = 260
const HORIZON = 182

type Props = {
  minutes: number
  habitLabel: string
  startedAt: number
  dayFocus?: number
  goal?: number
  reveal?: boolean
  width?: number
}

export function PostcardArt({
  minutes,
  habitLabel,
  startedAt,
  showText = true,
}: {
  minutes: number
  habitLabel: string
  startedAt: number
  showText?: boolean
}) {
  const uid = useId().replace(/:/g, '')
  const sky = skyFor(minutes)

  const detail = useMemo(() => {
    const rand = seeded(startedAt)
    const sunX = 60 + rand() * 80
    const stars = Array.from({ length: 22 }, () => ({
      x: rand() * W,
      y: rand() * HORIZON * 0.62,
      r: 0.4 + rand() * 0.8,
      o: 0.35 + rand() * 0.65,
    }))
    const clouds = Array.from({ length: 3 }, () => ({
      x: rand() * W,
      y: HORIZON * (0.25 + rand() * 0.5),
      w: 40 + rand() * 70,
      h: 1.6 + rand() * 2.2,
    }))
    return { sunX, stars, clouds }
  }, [startedAt])

  const sunY = sky.sunY * HORIZON
  const set = sunY > HORIZON - 4
  const glowY = Math.min(sunY, HORIZON)
  const reflect = Math.max(0, Math.min(1, 1.25 - sky.depth * 1.6))
  const date = new Date(startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const id = (name: string) => `${name}-${uid}`

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
      <Defs>
        <LinearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky.top} />
          <Stop offset="0.42" stopColor={sky.upper} />
          <Stop offset="0.76" stopColor={sky.lower} />
          <Stop offset="1" stopColor={sky.horizon} />
        </LinearGradient>
        <LinearGradient id={id('water')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky.waterTop} />
          <Stop offset="1" stopColor={sky.waterBottom} />
        </LinearGradient>
        <RadialGradient id={id('glow')}>
          <Stop offset="0" stopColor={sky.glow} stopOpacity={set ? 0.75 : 0.95} />
          <Stop offset="1" stopColor={sky.glow} stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id={id('shade')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <Stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </LinearGradient>
        <ClipPath id={id('above')}>
          <Rect width={W} height={HORIZON} />
        </ClipPath>
      </Defs>

      <Rect width={W} height={HORIZON} fill={`url(#${id('sky')})`} />

      {sky.stars > 0.02 && (
        <G fill="#ffffff">
          {detail.stars.map((s, i) => (
            <Circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o * sky.stars} />
          ))}
        </G>
      )}

      <G clipPath={`url(#${id('above')})`}>
        <Ellipse
          cx={detail.sunX}
          cy={glowY}
          rx={set ? 120 : 62}
          ry={set ? 46 : 62}
          fill={`url(#${id('glow')})`}
        />
        {!set && <Circle cx={detail.sunX} cy={sunY} r={14} fill={sky.sun} />}
        {detail.clouds.map((c, i) => (
          <Ellipse key={i} cx={c.x} cy={c.y} rx={c.w / 2} ry={c.h} fill={sky.lower} opacity={0.32} />
        ))}
      </G>

      <Rect y={HORIZON} width={W} height={H - HORIZON} fill={`url(#${id('water')})`} />
      {reflect > 0 && (
        <G fill={sky.glow}>
          {[0, 1, 2, 3].map((i) => (
            <Rect
              key={i}
              x={detail.sunX - (22 - i * 5)}
              y={HORIZON + 4 + i * 9}
              width={44 - i * 10}
              height={2}
              opacity={(0.8 - i * 0.18) * reflect}
            />
          ))}
        </G>
      )}

      {showText && (
        <>
          <Rect width={W} height={H} fill={`url(#${id('shade')})`} />
          <SvgText x={14} y={22} fill="#ffffff" fillOpacity={0.8} fontSize={9.5} fontFamily={fonts.medium} letterSpacing={1.4}>
            FLOWSTATE
          </SvgText>
          <SvgText x={14} y={226} fill="#ffffff" fontSize={22} fontFamily={fonts.bold}>
            {formatMinutes(minutes)}
          </SvgText>
          <SvgText x={14} y={245} fill="#ffffff" fillOpacity={0.86} fontSize={11.5} fontFamily={fonts.medium}>
            {habitLabel} · {date}
          </SvgText>
        </>
      )}
    </Svg>
  )
}

export default function Postcard({
  minutes,
  habitLabel,
  startedAt,
  dayFocus,
  goal,
  reveal = false,
  width = 228,
}: Props) {
  const [flipped, setFlipped] = useState(false)
  const flipAnim = useRef(new Animated.Value(0)).current
  const revealAnim = useRef(new Animated.Value(reveal ? 0 : 1)).current

  const sky = skyFor(minutes)
  const when = new Date(startedAt)
  const dateLabel = when.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  const timeLabel = when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  useEffect(() => {
    if (!reveal) return
    Animated.timing(revealAnim, {
      toValue: 1,
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }, [reveal, revealAnim])

  const toggleFlip = () => {
    hapticLight()
    const next = !flipped
    setFlipped(next)
    Animated.timing(flipAnim, {
      toValue: next ? 1 : 0,
      duration: 620,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
      useNativeDriver: true,
    }).start()
  }

  const frontRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] })
  const backRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] })
  const revealY = revealAnim.interpolate({ inputRange: [0, 1], outputRange: [28, 0] })
  const revealScale = revealAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] })

  const height = (width * H) / W

  return (
    <Animated.View
      style={{
        opacity: revealAnim,
        transform: [{ translateY: revealY }, { scale: revealScale }],
      }}
    >
      <Pressable
        onPress={toggleFlip}
        accessibilityRole="button"
        accessibilityLabel={flipped ? 'Show the front of the postcard' : 'Flip the postcard over'}
        style={[styles.container, { width, height }]}
      >
        {/* Front face */}
        <Animated.View
          style={[
            styles.face,
            {
              transform: [{ perspective: 1200 }, { rotateY: frontRotate }],
            },
          ]}
        >
          <PostcardArt minutes={minutes} habitLabel={habitLabel} startedAt={startedAt} />
        </Animated.View>

        {/* Back face */}
        <Animated.View
          style={[
            styles.face,
            styles.back,
            {
              transform: [{ perspective: 1200 }, { rotateY: backRotate }],
            },
          ]}
        >
          <ExpoLinearGradient
            colors={['#0e1626', '#0e1626', 'rgba(196, 104, 46, 0.22)']}
            locations={[0, 0.55, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          <View style={styles.stamp}>
            <View style={styles.stampInner}>
              <PostcardArt minutes={minutes} habitLabel={habitLabel} startedAt={startedAt} showText={false} />
            </View>
          </View>

          <Text style={styles.when}>
            {dateLabel}
            {'\n'}
            {timeLabel}
          </Text>

          <Text style={styles.what}>
            {formatMinutes(minutes)} of {habitLabel}
          </Text>

          <View style={styles.rows}>
            <View style={styles.row}>
              <Text style={styles.rowKey}>Sky reached</Text>
              <Text style={styles.rowVal}>{sky.name}</Text>
            </View>
            {dayFocus != null && goal != null && (
              <View style={styles.row}>
                <Text style={styles.rowKey}>Day’s focus</Text>
                <Text style={styles.rowVal}>
                  {formatMinutes(dayFocus)} of {formatMinutes(goal)}
                </Text>
              </View>
            )}
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  face: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    borderRadius: 18,
    backfaceVisibility: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.55,
    shadowRadius: 28,
    elevation: 16,
  },
  back: {
    backgroundColor: '#0e1626',
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  stamp: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 48,
    height: 62,
    padding: 3,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(238, 245, 252, 0.35)',
    borderRadius: 6,
  },
  stampInner: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: 3,
  },
  when: {
    maxWidth: '68%',
    marginBottom: 10,
    fontSize: 10.5,
    fontFamily: fonts.medium,
    lineHeight: 16,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: colors.textFaint,
  },
  what: {
    maxWidth: '70%',
    fontSize: 20,
    fontFamily: fonts.bold,
    lineHeight: 24,
    letterSpacing: -0.4,
    color: colors.ice,
  },
  rows: {
    marginTop: 'auto',
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderTopColor: 'rgba(238, 245, 252, 0.2)',
    paddingTop: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
  },
  rowKey: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    color: colors.textMuted,
  },
  rowVal: {
    fontSize: 12.5,
    fontFamily: fonts.medium,
    color: colors.ice,
    textAlign: 'right',
  },
})
