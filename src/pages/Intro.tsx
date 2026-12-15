import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'
import { ArrowIcon, CheckIcon } from '../components/Icons'
import { Wordmark } from '../components/Logo'
import { useFrameDimensions } from '../components/PhoneFrame'
import { Starfield } from '../components/Starfield'
import { SunsetBackground } from '../components/SunsetBackground'
import {
  enterSunsetImage,
  introSections,
  photoSource,
  type IntroSection,
} from '../content/introSections'
import { onboardingQuestions, type OnboardingQuestion } from '../content/onboardingQuestions'
import { hapticLight, hapticMedium, hapticSelection } from '../lib/haptics'
import { markIntroSeen } from '../lib/introState'
import { firstName, getAnswers, getName, saveAnswers, saveName, type Answers } from '../lib/profile'
import { answersStore } from '../lib/useTracker'
import { colors, GUTTER, fonts } from '../theme'

const STEPS = ['opening', 'name', ...onboardingQuestions.map((q) => q.id), 'enter']
const LAST = STEPS.length - 1
const NAME_STEP = 1
const FIRST_QUESTION_STEP = NAME_STEP + 1
const NAME_MAX = 40

const namePhoto = introSections[0].photo

type PhotoGrade = 'name' | 'habits' | 'focusTime' | 'obstacle'

function PanelPhoto({ photo, grade }: { photo: IntroSection['photo']; grade: PhotoGrade }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image
        source={photoSource(photo)}
        style={styles.bgImage}
        resizeMode="cover"
      />

      {grade === 'name' && (
        <>
          {/* Rich cool navy-slate sky tint over the upper clouds + delicate, thin sunset horizon
              ribbon right at the far shoreline (~49.8%), stopping cleanly before the water/city. */}
          <LinearGradient
            colors={[
              'rgba(18, 38, 72, 0.42)',
              'rgba(28, 54, 92, 0.36)',
              'rgba(38, 66, 104, 0.28)',
              'rgba(48, 74, 108, 0.18)',
              'rgba(160, 148, 144, 0.12)',
              'rgba(228, 152, 96, 0.22)',
              'rgba(236, 138, 78, 0.32)',
              'rgba(224, 128, 74, 0.12)',
              'rgba(8, 16, 32, 0.18)',
              'rgba(7, 12, 24, 0.28)',
            ]}
            locations={[0, 0.16, 0.32, 0.42, 0.462, 0.484, 0.498, 0.508, 0.522, 1]}
            style={StyleSheet.absoluteFill}
          />
        </>
      )}

      {grade === 'habits' && (
        /* Signature dark navy-blue atmosphere over the night skyscraper — no vertical orange strip */
        <LinearGradient
          colors={[
            'rgba(10, 26, 54, 0.46)',
            'rgba(16, 36, 70, 0.28)',
            'rgba(14, 28, 54, 0.22)',
            'rgba(10, 18, 36, 0.44)',
          ]}
          locations={[0, 0.35, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />
      )}

      {grade === 'focusTime' && (
        <>
          {/* Dark navy-blue night tint across the room */}
          <LinearGradient
            colors={[
              'rgba(10, 24, 52, 0.58)',
              'rgba(14, 32, 64, 0.44)',
              'rgba(12, 26, 54, 0.48)',
              'rgba(8, 16, 34, 0.66)',
            ]}
            locations={[0, 0.38, 0.72, 1]}
            style={StyleSheet.absoluteFill}
          />
          {/* Soft, organic warm golden-amber illumination radiating from beneath the lamp shade */}
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id="lamp-bulb" cx="76%" cy="48%" rx="26%" ry="10%" fx="76%" fy="47%">
                <Stop offset="0%" stopColor="#ffe4b5" stopOpacity={0.52} />
                <Stop offset="48%" stopColor="#f0a856" stopOpacity={0.24} />
                <Stop offset="100%" stopColor="#dc8c42" stopOpacity={0} />
              </RadialGradient>
              <RadialGradient id="lamp-spill" cx="74%" cy="60%" rx="44%" ry="24%" fx="76%" fy="49%">
                <Stop offset="0%" stopColor="#f6b464" stopOpacity={0.38} />
                <Stop offset="45%" stopColor="#dc9248" stopOpacity={0.18} />
                <Stop offset="80%" stopColor="#b07038" stopOpacity={0.05} />
                <Stop offset="100%" stopColor="#0a1834" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={0} width={100} height={100} fill="url(#lamp-spill)" />
            <Rect x={0} y={0} width={100} height={100} fill="url(#lamp-bulb)" />
          </Svg>
        </>
      )}

      {grade === 'obstacle' && (
        <LinearGradient
          colors={['rgba(10, 24, 52, 0.34)', 'rgba(14, 30, 58, 0.12)', 'transparent', 'rgba(8, 16, 32, 0.38)']}
          locations={[0, 0.3, 0.65, 1]}
          style={StyleSheet.absoluteFill}
        />
      )}

      {/* Clean top & bottom readability vignette */}
      <LinearGradient
        colors={['rgba(7, 10, 18, 0.58)', 'transparent', 'transparent', 'rgba(7, 10, 18, 0.68)']}
        locations={[0, 0.25, 0.68, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  )
}

function Choices({
  question,
  selected,
  onChange,
}: {
  question: OnboardingQuestion
  selected: string[]
  onChange: (next: string[]) => void
}) {
  const toggle = (id: string) => {
    hapticSelection()
    if (!question.multi) return onChange([id])
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])
  }

  if (question.multi) {
    const isOdd = question.options.length % 2 === 1
    return (
      <View style={styles.choicesGrid}>
        {question.options.map((option, idx) => {
          const on = selected.includes(option.id)
          const fullWidth = isOdd && idx === question.options.length - 1
          return (
            <Pressable
              key={option.id}
              onPress={() => toggle(option.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={({ pressed }) => [
                styles.choice,
                styles.choiceGridItem,
                fullWidth && styles.choiceFullWidth,
                on && styles.choiceSelected,
                pressed && styles.choicePressed,
              ]}
            >
              <Text style={[styles.choiceLabel, styles.choiceGridLabel, on && styles.choiceLabelSelected]} numberOfLines={2}>
                {option.label}
              </Text>
              <View style={[styles.choiceCheck, on && styles.choiceCheckSelected]}>
                {on && <CheckIcon size={12} color={colors.ice} strokeWidth={2.4} />}
              </View>
            </Pressable>
          )
        })}
      </View>
    )
  }

  return (
    <View style={styles.choicesList}>
      {question.options.map((option) => {
        const on = selected.includes(option.id)
        return (
          <Pressable
            key={option.id}
            onPress={() => toggle(option.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={({ pressed }) => [
              styles.choice,
              on && styles.choiceSelected,
              pressed && styles.choicePressed,
            ]}
          >
            <Text style={[styles.choiceLabel, on && styles.choiceLabelSelected]}>{option.label}</Text>
            <View style={[styles.choiceDot, on && styles.choiceDotSelected]}>
              {on && <View style={styles.choiceDotInner} />}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

export default function Intro({ onComplete }: { onComplete: () => void }) {
  const insets = useSafeAreaInsets()
  const { width, height } = useFrameDimensions()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(getName)
  const [nameFocused, setNameFocused] = useState(false)
  const [answers, setAnswers] = useState<Answers>(getAnswers)
  const [leaving, setLeaving] = useState(false)

  const nameRef = useRef<ComponentRef<typeof TextInput>>(null)
  const fadeAnim = useRef(new Animated.Value(1)).current
  const slideAnim = useRef(new Animated.Value(0)).current
  const leaveAnim = useRef(new Animated.Value(1)).current

  const goTo = (nextStep: number, after?: () => void) => {
    const clamped = Math.max(0, Math.min(LAST, nextStep))
    if (clamped === step) return
    const forward = clamped > step
    Keyboard.dismiss()
    hapticLight()

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: forward ? -24 : 24,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setStep(clamped)
      slideAnim.setValue(forward ? 28 : -28)
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => after?.())
    })
  }

  useEffect(() => {
    if (step === NAME_STEP) {
      const t = setTimeout(() => nameRef.current?.focus(), 320)
      return () => clearTimeout(t)
    }
  }, [step])

  const trimmedName = name.trim()

  const submitName = () => {
    if (!trimmedName) {
      nameRef.current?.focus()
      return
    }
    saveName(trimmedName)
    goTo(FIRST_QUESTION_STEP)
  }

  const answerQuestion = (id: string, chosen: string[]) => {
    setAnswers((current) => {
      const next = { ...current, [id]: chosen }
      saveAnswers(next)
      answersStore.set(next)
      return next
    })
  }

  const enter = () => {
    if (leaving) return
    hapticMedium()
    markIntroSeen()
    setLeaving(true)
    Animated.timing(leaveAnim, {
      toValue: 0,
      duration: 420,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }).start(() => onComplete())
  }

  const isLast = step === LAST
  const first = firstName(trimmedName)
  const questionIndex = step - FIRST_QUESTION_STEP
  const activeQuestion =
    questionIndex >= 0 && questionIndex < onboardingQuestions.length
      ? onboardingQuestions[questionIndex]
      : null

  const wordmarkWidth = Math.min(width * 0.78, 320)
  const topInset = Math.max(14, insets.top + 8)
  const bottomInset = Math.max(32, insets.bottom + 24)

  return (
    <Animated.View style={[styles.root, { opacity: leaveAnim }]}>
      {/* Background per step */}
      {step === 0 && (
        <>
          <SunsetBackground />
          <Starfield />
        </>
      )}

      {step === NAME_STEP && <PanelPhoto photo={namePhoto} grade="name" />}

      {activeQuestion && (
        activeQuestion.photo ? (
          <PanelPhoto
            photo={activeQuestion.photo}
            grade={(activeQuestion.id as PhotoGrade) || 'habits'}
          />
        ) : (
          <>
            <SunsetBackground />
            <Starfield />
          </>
        )
      )}

      {isLast && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image
            source={enterSunsetImage}
            style={[styles.bgImage, styles.enterBgImage]}
            resizeMode="cover"
            blurRadius={Platform.OS === 'ios' ? 10 : 6}
          />
          <LinearGradient
            colors={['rgba(7, 15, 29, 0.52)', 'rgba(7, 15, 29, 0.12)', 'rgba(7, 15, 29, 0.08)', 'rgba(7, 15, 29, 0.58)']}
            locations={[0, 0.3, 0.58, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>
      )}

      {/* Story-style progress bar */}
      {step > 0 && (
        <View style={[styles.progressRow, { top: topInset }]}>
          {STEPS.slice(1).map((s, i) => {
            const filled = step >= i + 1
            return (
              <View key={s} style={styles.progressTrack}>
                <View style={[styles.progressFill, filled && styles.progressFillActive]} />
              </View>
            )
          })}
        </View>
      )}

      {/* Top chrome (brand + back) */}
      {step > 0 && !isLast && (
        <View style={[styles.chrome, { top: topInset + 18 }]}>
          <Wordmark width={92} />
          <Pressable onPress={() => goTo(step - 1)} hitSlop={12}>
            <Text style={styles.backText}>Back</Text>
          </Pressable>
        </View>
      )}

      {/* Step content */}
      <Animated.View
        style={[
          styles.stepContainer,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}
      >
        {/* Step 0: Opening */}
        {step === 0 && (
          <View style={[styles.opening, { paddingBottom: bottomInset + 20 }]}>
            <View style={styles.openingCenter}>
              <Wordmark width={wordmarkWidth} />
            </View>
            <Pressable
              onPress={() => goTo(NAME_STEP)}
              style={({ pressed }) => [styles.continueBtn, styles.openingContinue, pressed && styles.btnPressed]}
            >
              {Platform.OS !== 'web' && <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />}
              <Text style={[styles.continueText, styles.openingContinueText]}>Continue</Text>
              <ArrowIcon size={18} color={colors.ice} />
            </Pressable>
          </View>
        )}

        {/* Step 1: Name */}
        {step === NAME_STEP && (
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={[styles.ask, { paddingTop: Math.max(topInset + 130, height * 0.245) }]}>
              <Text style={styles.askHeading}>{'What should\nwe call you?'}</Text>
              <View style={styles.nameFieldWrap}>
                <TextInput
                  ref={nameRef}
                  value={name}
                  onChangeText={setName}
                  onFocus={() => setNameFocused(true)}
                  onBlur={() => setNameFocused(false)}
                  placeholder="Your name"
                  placeholderTextColor={colors.textFaint}
                  autoCapitalize="words"
                  autoCorrect={false}
                  maxLength={NAME_MAX}
                  returnKeyType="next"
                  onSubmitEditing={submitName}
                  selectionColor={colors.ember}
                  style={[styles.nameInput, nameFocused && styles.nameInputFocused]}
                />
              </View>
              <Pressable
                onPress={submitName}
                disabled={!trimmedName}
                style={({ pressed }) => [
                  styles.continueBtn,
                  !trimmedName && styles.btnDisabled,
                  pressed && trimmedName && styles.btnPressed,
                ]}
              >
                {Platform.OS !== 'web' && <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />}
                <Text style={styles.continueText}>Continue</Text>
                <ArrowIcon size={16} color={colors.ice} />
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        )}

        {/* Steps 2..4: Questions */}
        {activeQuestion && (
          <ScrollView
            contentContainerStyle={[
              styles.ask,
              styles.askQuestion,
              { paddingTop: topInset + 84, paddingBottom: bottomInset + 24 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {activeQuestion.eyebrow && (
              <Text style={styles.eyebrow}>{activeQuestion.eyebrow}</Text>
            )}
            <Text style={styles.questionHeading}>{activeQuestion.lines.join('\n')}</Text>
            <View style={styles.choicesWrap}>
              <Choices
                question={activeQuestion}
                selected={answers[activeQuestion.id] ?? []}
                onChange={(next) => answerQuestion(activeQuestion.id, next)}
              />
            </View>
            <Pressable
              onPress={() => {
                if ((answers[activeQuestion.id] ?? []).length) goTo(step + 1)
              }}
              disabled={!(answers[activeQuestion.id] ?? []).length}
              style={({ pressed }) => [
                styles.continueBtn,
                !(answers[activeQuestion.id] ?? []).length && styles.btnDisabled,
                pressed && !!(answers[activeQuestion.id] ?? []).length && styles.btnPressed,
              ]}
            >
              <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
              <Text style={styles.continueText}>Continue</Text>
              <ArrowIcon size={16} color={colors.ice} />
            </Pressable>
          </ScrollView>
        )}

        {/* Final step: Enter */}
        {isLast && (
          <View style={[styles.enterContent, { paddingTop: topInset + 110, paddingBottom: bottomInset + 28 }]}>
            <View style={styles.enterTextWrap}>
              {!!first && <Text style={styles.enterHello}>Welcome, {first}.</Text>}
              <Text style={styles.enterStatement}>
                One private place to become who you intend to be.
              </Text>
            </View>

            <Pressable
              onPress={enter}
              style={({ pressed }) => [styles.enterBtn, pressed && styles.btnPressed]}
            >
              <LinearGradient
                colors={['#ffffff', '#e8f0f8']}
                style={StyleSheet.absoluteFill}
              />
              <Text style={styles.enterBtnLabel}>
                Enter <Text style={styles.enterBtnEm}>Flowstate</Text>
              </Text>
              <View style={styles.enterBtnIcon}>
                <ArrowIcon size={18} color={colors.ice} />
              </View>
            </Pressable>
          </View>
        )}
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.night950,
  },
  flex: {
    flex: 1,
  },
  bgImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  enterBgImage: {
    opacity: 0.92,
    transform: [{ scale: 1.08 }],
  },
  progressRow: {
    position: 'absolute',
    left: GUTTER,
    right: GUTTER,
    zIndex: 20,
    flexDirection: 'row',
    gap: 5,
  },
  progressTrack: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(238, 245, 252, 0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    width: '0%',
    height: '100%',
    backgroundColor: colors.ice,
  },
  progressFillActive: {
    width: '100%',
  },
  chrome: {
    position: 'absolute',
    left: GUTTER,
    right: GUTTER,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backText: {
    fontSize: 13.5,
    fontFamily: fonts.medium,
    letterSpacing: 0.5,
    color: colors.haze,
    paddingVertical: 6,
  },
  stepContainer: {
    flex: 1,
  },
  opening: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  openingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 40,
  },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 10,
    height: 48,
    paddingLeft: 22,
    paddingRight: 18,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.22)',
    backgroundColor: 'rgba(238, 245, 252, 0.08)',
    overflow: 'hidden',
  },
  openingContinue: {
    alignSelf: 'center',
    height: 54,
    paddingLeft: 28,
    paddingRight: 22,
    gap: 12,
  },
  continueText: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.ice,
  },
  openingContinueText: {
    fontFamily: fonts.regular,
    fontSize: 16.5,
  },
  btnPressed: {
    transform: [{ scale: 0.96 }],
  },
  btnDisabled: {
    opacity: 0.38,
  },
  ask: {
    paddingHorizontal: GUTTER,
  },
  askQuestion: {
    flexGrow: 1,
  },
  eyebrow: {
    marginBottom: 12,
    fontSize: 12.5,
    fontFamily: fonts.medium,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.haze,
  },
  askHeading: {
    fontSize: 44,
    fontFamily: fonts.black,
    lineHeight: 45,
    letterSpacing: -1.8,
    color: colors.ice,
  },
  questionHeading: {
    fontSize: 38,
    fontFamily: fonts.black,
    lineHeight: 40,
    letterSpacing: -1.4,
    color: colors.ice,
  },
  nameFieldWrap: {
    marginTop: 58,
    marginBottom: 28,
  },
  nameInput: {
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(238, 245, 252, 0.55)',
    fontSize: 26,
    fontFamily: fonts.medium,
    letterSpacing: -0.4,
    color: colors.ice,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  nameInputFocused: {
    borderBottomColor: colors.ice,
  },
  choicesWrap: {
    marginTop: 28,
    marginBottom: 24,
  },
  choicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choicesList: {
    gap: 8,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 54,
    paddingLeft: 16,
    paddingRight: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.12)',
    backgroundColor: 'rgba(7, 10, 18, 0.48)',
  },
  choiceGridItem: {
    width: '48.6%',
    paddingLeft: 14,
    paddingRight: 12,
  },
  choiceFullWidth: {
    width: '100%',
  },
  choiceSelected: {
    backgroundColor: colors.ice,
    borderColor: colors.ice,
  },
  choicePressed: {
    transform: [{ scale: 0.975 }],
  },
  choiceLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: fonts.medium,
    lineHeight: 19,
    color: colors.ice,
  },
  choiceGridLabel: {
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  choiceLabelSelected: {
    color: colors.night900,
  },
  choiceCheck: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(238, 245, 252, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceCheckSelected: {
    backgroundColor: colors.night900,
    borderColor: colors.night900,
  },
  choiceDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(238, 245, 252, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceDotSelected: {
    borderColor: colors.night900,
  },
  choiceDotInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.night900,
  },
  enterContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GUTTER,
  },
  enterTextWrap: {
    alignItems: 'center',
    maxWidth: 320,
  },
  enterHello: {
    fontSize: 34,
    fontFamily: fonts.black,
    letterSpacing: -1.2,
    color: colors.ice,
    textAlign: 'center',
    marginBottom: 10,
  },
  enterStatement: {
    fontSize: 24,
    fontFamily: fonts.medium,
    lineHeight: 30,
    letterSpacing: -0.4,
    color: colors.ice,
    textAlign: 'center',
  },
  enterBtn: {
    width: '100%',
    maxWidth: 340,
    height: 72,
    borderRadius: 999,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 28,
    paddingRight: 10,
    shadowColor: '#ff9650',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 28,
    elevation: 14,
  },
  enterBtnLabel: {
    fontSize: 19,
    fontFamily: fonts.medium,
    letterSpacing: -0.3,
    color: colors.night900,
  },
  enterBtnEm: {
    fontFamily: fonts.script,
    fontSize: 38,
    letterSpacing: 0.4,
  },
  enterBtnIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.night900,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
