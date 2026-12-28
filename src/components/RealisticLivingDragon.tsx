import React from 'react';
import { DragonElement, ELEMENT_META } from '../utils/dragonSystem';
import bodyImg from '../assets/images/dragon_rig/body.webp';
import wingLeftImg from '../assets/images/dragon_rig/wing_left.webp';
import wingRightImg from '../assets/images/dragon_rig/wing_right.webp';
import tailImg from '../assets/images/dragon_rig/tail.webp';
import armNearUpperImg from '../assets/images/dragon_rig/arm_near_upper.webp';
import armNearHandImg from '../assets/images/dragon_rig/arm_near_hand.webp';
import armFarUpperImg from '../assets/images/dragon_rig/arm_far_upper.webp';
import armFarHandImg from '../assets/images/dragon_rig/arm_far_hand.webp';

export type DragonMotionPose = 'idle' | 'lunge' | 'hurt' | 'attack' | 'defend';

export interface RealisticLivingDragonProps {
  element: DragonElement;
  facing?: 'right' | 'left';
  pose?: DragonMotionPose;
  className?: string;
  style?: React.CSSProperties;
  alt?: string;
}

/**
 * 2-bone hierarchical skeletal rig of the realistic obsidian crimson dragon.
 * Source geometry naturally faces RIGHT; `facing="left"` mirrors cleanly around X.
 */
export const RealisticLivingDragon: React.FC<RealisticLivingDragonProps> = ({
  element,
  facing = 'right',
  pose = 'idle',
  className = '',
  style,
  alt = 'التنين الأسطوري',
}) => {
  const elem = ELEMENT_META[element] || ELEMENT_META.fire;
  const activePose: 'idle' | 'attack' | 'defend' | 'hurt' =
    pose === 'lunge' || pose === 'attack'
      ? 'attack'
      : pose === 'defend'
      ? 'defend'
      : pose === 'hurt'
      ? 'hurt'
      : 'idle';

  const outerFilter = [
    elem.filter !== 'none' ? elem.filter : '',
    `drop-shadow(0 12px 22px rgba(0, 0, 0, 0.85))`,
    `drop-shadow(0 0 14px ${elem.glow})`,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      role="img"
      aria-label={alt}
      className={`rld-root ${className}`.trim()}
      data-pose={activePose}
      style={{
        position: 'relative',
        aspectRatio: '1 / 1',
        userSelect: 'none',
        pointerEvents: 'none',
        transform: facing === 'left' ? 'scaleX(-1)' : undefined,
        filter: outerFilter,
        willChange: 'transform',
        ...style,
      }}
    >
      <style>{`
        /* Core living idle breathing & subtle weight shift */
        @keyframes rldBreath {
          0%, 100% { transform: translate3d(0, 0, 0) scaleY(1) scaleX(1); }
          45% { transform: translate3d(0.4%, -1.4%, 0) scaleY(1.022) scaleX(1.012); }
          75% { transform: translate3d(-0.2%, -0.5%, 0) scaleY(1.008) scaleX(1.004); }
        }
        @keyframes rldEmberGlow {
          0%, 100% { opacity: 0.45; transform: scale(0.95); }
          50% { opacity: 0.88; transform: scale(1.12); }
        }
        @keyframes rldTailIdle {
          0%, 100% { transform: rotate(-4deg); }
          50% { transform: rotate(5.5deg); }
        }
        @keyframes rldWingLeftIdle {
          0%, 100% { transform: rotate(-2.5deg) scaleX(1); }
          50% { transform: rotate(4deg) scaleX(0.985); }
        }
        @keyframes rldWingRightIdle {
          0%, 100% { transform: rotate(2.5deg) scaleX(1); }
          50% { transform: rotate(-4deg) scaleX(0.985); }
        }

        /* Realistic 2-bone near arm: upper arm swings from shoulder while forearm+claw independently flex & open */
        @keyframes rldNearShoulderIdle {
          0%   { transform: rotate(-4deg); }
          28%  { transform: rotate(9deg); }
          62%  { transform: rotate(-2deg); }
          82%  { transform: rotate(5deg); }
          100% { transform: rotate(-4deg); }
        }
        @keyframes rldNearElbowIdle {
          0%   { transform: rotate(-8deg); }
          24%  { transform: rotate(13deg); }
          52%  { transform: rotate(3deg); }
          78%  { transform: rotate(-11deg); }
          100% { transform: rotate(-8deg); }
        }

        /* Realistic 2-bone far arm: independent asymmetric rhythm for natural living motion */
        @keyframes rldFarShoulderIdle {
          0%   { transform: rotate(5deg); }
          32%  { transform: rotate(-10deg); }
          66%  { transform: rotate(3deg); }
          86%  { transform: rotate(-7deg); }
          100% { transform: rotate(5deg); }
        }
        @keyframes rldFarElbowIdle {
          0%   { transform: rotate(9deg); }
          30%  { transform: rotate(-14deg); }
          58%  { transform: rotate(-3deg); }
          84%  { transform: rotate(12deg); }
          100% { transform: rotate(9deg); }
        }

        /* Attack / Lunge / Flying Strike keyframes */
        @keyframes rldTorsoAttack {
          0%   { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          35%  { transform: translate3d(5%, -2.5%, 0) rotate(6deg) scale(1.06); }
          70%  { transform: translate3d(3%, 0.5%, 0) rotate(3deg) scale(1.03); }
          100% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
        }
        @keyframes rldWingLeftAttack {
          0%, 100% { transform: rotate(-14deg) scaleX(1.02); }
          50% { transform: rotate(15deg) scaleX(0.92); }
        }
        @keyframes rldWingRightAttack {
          0%, 100% { transform: rotate(14deg) scaleX(1.02); }
          50% { transform: rotate(-15deg) scaleX(0.92); }
        }
        @keyframes rldNearShoulderAttack {
          0%   { transform: rotate(6deg); }
          35%  { transform: rotate(22deg); }
          68%  { transform: rotate(12deg); }
          100% { transform: rotate(6deg); }
        }
        @keyframes rldNearElbowAttack {
          0%   { transform: rotate(8deg); }
          35%  { transform: rotate(26deg); }
          68%  { transform: rotate(10deg); }
          100% { transform: rotate(8deg); }
        }
        @keyframes rldFarShoulderAttack {
          0%   { transform: rotate(-8deg); }
          35%  { transform: rotate(-24deg); }
          68%  { transform: rotate(-12deg); }
          100% { transform: rotate(-8deg); }
        }
        @keyframes rldFarElbowAttack {
          0%   { transform: rotate(-10deg); }
          35%  { transform: rotate(-22deg); }
          68%  { transform: rotate(-8deg); }
          100% { transform: rotate(-10deg); }
        }

        /* Defend brace keyframes */
        @keyframes rldNearShoulderDefend {
          0%, 100% { transform: rotate(12deg); }
          50% { transform: rotate(17deg); }
        }
        @keyframes rldNearElbowDefend {
          0%, 100% { transform: rotate(16deg); }
          50% { transform: rotate(22deg); }
        }
        @keyframes rldFarShoulderDefend {
          0%, 100% { transform: rotate(-17deg); }
          50% { transform: rotate(-23deg); }
        }
        @keyframes rldFarElbowDefend {
          0%, 100% { transform: rotate(-16deg); }
          50% { transform: rotate(-22deg); }
        }

        /* Hurt recoil keyframes */
        @keyframes rldTorsoHurt {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          30% { transform: translate3d(-5%, 1%, 0) rotate(-5deg); filter: brightness(1.65); }
          70% { transform: translate3d(-2%, 0, 0) rotate(-2deg); }
        }

        /* Bind animations cleanly per pose */
        .rld-root[data-pose="idle"] .rld-rig-body { animation: rldBreath 3.6s ease-in-out infinite; }
        .rld-root[data-pose="idle"] .rld-tail { animation: rldTailIdle 4.3s ease-in-out infinite; }
        .rld-root[data-pose="idle"] .rld-wing-l { animation: rldWingLeftIdle 3.8s ease-in-out infinite; }
        .rld-root[data-pose="idle"] .rld-wing-r { animation: rldWingRightIdle 3.8s ease-in-out infinite; }
        .rld-root[data-pose="idle"] .rld-near-sh { animation: rldNearShoulderIdle 3.9s ease-in-out infinite; }
        .rld-root[data-pose="idle"] .rld-near-el { animation: rldNearElbowIdle 3.1s ease-in-out infinite; }
        .rld-root[data-pose="idle"] .rld-far-sh { animation: rldFarShoulderIdle 4.4s ease-in-out infinite; }
        .rld-root[data-pose="idle"] .rld-far-el { animation: rldFarElbowIdle 3.35s ease-in-out infinite; }

        .rld-root[data-pose="attack"] .rld-rig-body { animation: rldTorsoAttack 0.44s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
        .rld-root[data-pose="attack"] .rld-tail { animation: rldTailIdle 0.8s ease-in-out infinite; }
        .rld-root[data-pose="attack"] .rld-wing-l { animation: rldWingLeftAttack 0.34s ease-in-out infinite; }
        .rld-root[data-pose="attack"] .rld-wing-r { animation: rldWingRightAttack 0.34s ease-in-out infinite; }
        .rld-root[data-pose="attack"] .rld-near-sh { animation: rldNearShoulderAttack 0.44s ease-out infinite; }
        .rld-root[data-pose="attack"] .rld-near-el { animation: rldNearElbowAttack 0.44s ease-out infinite; }
        .rld-root[data-pose="attack"] .rld-far-sh { animation: rldFarShoulderAttack 0.44s ease-out infinite; }
        .rld-root[data-pose="attack"] .rld-far-el { animation: rldFarElbowAttack 0.44s ease-out infinite; }

        .rld-root[data-pose="defend"] .rld-rig-body { animation: rldBreath 2.4s ease-in-out infinite; }
        .rld-root[data-pose="defend"] .rld-tail { animation: rldTailIdle 2.8s ease-in-out infinite; }
        .rld-root[data-pose="defend"] .rld-wing-l { animation: rldWingLeftIdle 2.2s ease-in-out infinite; }
        .rld-root[data-pose="defend"] .rld-wing-r { animation: rldWingRightIdle 2.2s ease-in-out infinite; }
        .rld-root[data-pose="defend"] .rld-near-sh { animation: rldNearShoulderDefend 1.8s ease-in-out infinite; }
        .rld-root[data-pose="defend"] .rld-near-el { animation: rldNearElbowDefend 1.8s ease-in-out infinite; }
        .rld-root[data-pose="defend"] .rld-far-sh { animation: rldFarShoulderDefend 1.8s ease-in-out infinite; }
        .rld-root[data-pose="defend"] .rld-far-el { animation: rldFarElbowDefend 1.8s ease-in-out infinite; }

        .rld-root[data-pose="hurt"] .rld-rig-body { animation: rldTorsoHurt 0.34s ease-out; }
        .rld-root[data-pose="hurt"] .rld-near-sh { transform: rotate(-16deg); }
        .rld-root[data-pose="hurt"] .rld-far-sh { transform: rotate(-18deg); }

        .rld-ember-pulse { animation: rldEmberGlow 2.4s ease-in-out infinite; }

        @media (prefers-reduced-motion: reduce) {
          .rld-rig-body, .rld-tail, .rld-wing-l, .rld-wing-r,
          .rld-near-sh, .rld-near-el, .rld-far-sh, .rld-far-el, .rld-ember-pulse {
            animation: none !important;
          }
        }
      `}</style>

      {/* Master Torso/Breathing Anchor (moves wings, tail, body, and both 2-bone arms cohesively!) */}
      <div
        className="rld-rig-body"
        style={{
          position: 'absolute',
          inset: 0,
          transformOrigin: '56% 88%',
        }}
      >
        {/* 1. Tail (behind legs & torso) */}
        <img
          src={tailImg}
          alt=""
          draggable={false}
          className="rld-tail"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            transformOrigin: '43.4% 77.3%',
          }}
        />

        {/* 2. Far Wing (right on canvas) */}
        <img
          src={wingRightImg}
          alt=""
          draggable={false}
          className="rld-wing-r"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            transformOrigin: '66.8% 38.7%',
          }}
        />

        {/* 3. Near Wing (left on canvas) */}
        <img
          src={wingLeftImg}
          alt=""
          draggable={false}
          className="rld-wing-l"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            transformOrigin: '44.7% 38.9%',
          }}
        />

        {/* 4. Far Arm 2-Bone FK (sits seamlessly behind torso right chest edge!) */}
        <div
          className="rld-far-sh"
          style={{
            position: 'absolute',
            inset: 0,
            transformOrigin: '68.0% 47.7%',
          }}
        >
          <img
            src={armFarUpperImg}
            alt=""
            draggable={false}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
            }}
          />
          <div
            className="rld-far-el"
            style={{
              position: 'absolute',
              inset: 0,
              transformOrigin: '75.6% 53.3%',
            }}
          >
            <img
              src={armFarHandImg}
              alt=""
              draggable={false}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'contain',
              }}
            />
          </div>
        </div>

        {/* 5. Main Dragon Body, Head, Legs & Molten Chest Core */}
        <img
          src={bodyImg}
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          }}
        />

        {/* Living Molten Chest Ember + Fiery Eye Pulse */}
        <div
          className="rld-ember-pulse"
          style={{
            position: 'absolute',
            left: '53%',
            top: '42%',
            width: '16%',
            height: '16%',
            borderRadius: '50%',
            background: `radial-gradient(circle, ${elem.glow} 0%, transparent 72%)`,
            mixBlendMode: 'screen',
          }}
        />
        <div
          className="rld-ember-pulse"
          style={{
            position: 'absolute',
            left: '62.5%',
            top: '17.4%',
            width: '4%',
            height: '4%',
            borderRadius: '50%',
            background: `radial-gradient(circle, #fff3b0 0%, ${elem.glow} 55%, transparent 80%)`,
            mixBlendMode: 'screen',
          }}
        />

        {/* 6. Near Arm 2-Bone FK (sits cleanly in front of torso, flexing shoulder + elbow/hand!) */}
        <div
          className="rld-near-sh"
          style={{
            position: 'absolute',
            inset: 0,
            transformOrigin: '47.5% 45.1%',
          }}
        >
          <img
            src={armNearUpperImg}
            alt=""
            draggable={false}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
            }}
          />
          <div
            className="rld-near-el"
            style={{
              position: 'absolute',
              inset: 0,
              transformOrigin: '40.6% 52.3%',
            }}
          >
            <img
              src={armNearHandImg}
              alt=""
              draggable={false}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'contain',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
