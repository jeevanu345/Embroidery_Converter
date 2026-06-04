import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store/useAppStore';
import { createCheckout } from '@/api/billing';
import type { PlanDefinition, SubscriptionTier } from '@/types';

const plans: PlanDefinition[] = [
  {
    name: 'Free',
    tier: 'free',
    monthlyPrice: 0,
    yearlyPrice: 0,
    jobLimit: 3,
    features: ['3 designs/month', 'Basic stitch types', 'DST export', 'Web preview', 'Community support'],
    hasStripeIntegration: false,
  },
  {
    name: 'Starter',
    tier: 'starter',
    monthlyPrice: 19,
    yearlyPrice: 190,
    jobLimit: 50,
    features: ['50 designs/month', 'All stitch types', 'Priority processing', 'Higher resolution', 'Email support'],
    hasStripeIntegration: false,
  },
  {
    name: 'Pro',
    tier: 'pro',
    monthlyPrice: 49,
    yearlyPrice: 490,
    jobLimit: 200,
    features: ['200 designs/month', 'Advanced underlay', 'Custom thread palettes', 'Batch processing', 'API access', 'Slack support'],
    hasStripeIntegration: false,
  },
  {
    name: 'Enterprise',
    tier: 'enterprise',
    monthlyPrice: 199,
    yearlyPrice: 1990,
    jobLimit: 'Unlimited',
    features: ['Unlimited designs', 'White-label export', 'Custom ML models', 'SSO integration', 'Dedicated support', 'SLA guarantee'],
    hasStripeIntegration: false,
  },
];

export default function LandingPage() {
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'yearly'>('monthly');
  const [loadingTier, setLoadingTier] = useState<string | null>(null);
  const navigate = useNavigate();
  const { user } = useAppStore();

  async function handleSelectPlan(tier: SubscriptionTier) {
    if (tier === 'free') {
      navigate('/register');
      return;
    }
    if (!user) {
      navigate(`/register?plan=${tier}`);
      return;
    }
    setLoadingTier(tier);
    try {
      const { checkoutUrl } = await createCheckout(tier, billingInterval);
      window.location.href = checkoutUrl;
    } catch {
      setLoadingTier(null);
    }
  }

  const isYearly = billingInterval === 'yearly';

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
        <span className="font-display font-bold text-xl text-accent">Embroidery AI</span>
        <div className="flex items-center gap-3">
          {user ? (
            <a href="/digitize" className="bg-accent hover:bg-accent-light text-black font-medium rounded-lg px-4 py-2 text-sm transition-colors">
              Dashboard
            </a>
          ) : (
            <>
              <a href="/login" className="text-muted hover:text-white text-sm transition-colors">Sign in</a>
              <a href="/register" className="bg-accent hover:bg-accent-light text-black font-medium rounded-lg px-4 py-2 text-sm transition-colors">
                Get started
              </a>
            </>
          )}
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-24 pb-20 px-6 text-center overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]">
          <svg width="100%" height="100%">
            <defs>
              <pattern id="threads" x="0" y="0" width="80" height="80" patternUnits="userSpaceOnUse">
                <path d="M0 40 Q20 20 40 40 T80 40" fill="none" stroke="#f59e0b" strokeWidth="0.5" />
                <path d="M0 60 Q20 40 40 60 T80 60" fill="none" stroke="#f59e0b" strokeWidth="0.3" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#threads)" />
          </svg>
        </div>
        <div className="relative max-w-4xl mx-auto">
          <h1 className="font-display font-extrabold text-5xl md:text-7xl leading-tight mb-6">
            Machine Embroidery, <span className="text-accent">Reimagined</span>
          </h1>
          <p className="text-lg md:text-xl text-muted max-w-2xl mx-auto mb-10">
            Turn any logo or image into a machine-ready DST embroidery file in under 2 minutes.
            Powered by AI computer vision. No manual digitizing required.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a
              href="/register"
              className="bg-accent hover:bg-accent-light text-black font-bold rounded-xl px-8 py-3.5 text-lg transition-colors"
            >
              Start for Free
            </a>
            <a
              href="#features"
              className="border border-border-subtle hover:border-accent/50 text-white rounded-xl px-8 py-3.5 text-lg transition-colors"
            >
              See how it works
            </a>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-6 max-w-6xl mx-auto">
        <h2 className="font-display font-bold text-3xl text-center mb-4">Why Embroidery AI?</h2>
        <p className="text-muted text-center mb-12 max-w-xl mx-auto">
          Our AI pipeline handles everything — from image segmentation to stitch path optimization.
        </p>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              title: 'Instant AI Digitizing',
              desc: 'Upload any PNG or JPEG and our machine learning pipeline automatically segments regions, classifies stitch types, and generates production-ready DST files.',
              icon: '🤖',
            },
            {
              title: 'Perfect DST Output',
              desc: 'Tajima-compatible DST binary format with precise stitch encoding, automatic underlay generation, pull compensation, and path optimization.',
              icon: '✨',
            },
            {
              title: 'Any Design, Any Fabric',
              desc: 'Tuned for cotton, polyester, denim, leather, silk and more. Adjustable density, color count, and pull compensation per design.',
              icon: '🧵',
            },
          ].map((f, i) => (
            <div key={i} className="bg-surface border border-border-subtle rounded-xl p-6 hover:border-accent/30 transition-colors">
              <div className="text-4xl mb-4">{f.icon}</div>
              <h3 className="font-display font-bold text-lg mb-2">{f.title}</h3>
              <p className="text-sm text-muted leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-6 max-w-4xl mx-auto">
        <h2 className="font-display font-bold text-3xl text-center mb-12">How It Works</h2>
        <div className="grid md:grid-cols-3 gap-8 relative">
          {[
            { step: '1', title: 'Upload', desc: 'Drag and drop your logo or design. We support PNG and JPEG up to 15MB.' },
            { step: '2', title: 'Configure', desc: 'Choose fabric type, stitch density, color count, and underlay settings.' },
            { step: '3', title: 'Download', desc: 'Get your DST file in under 2 minutes. Ready for any embroidery machine.' },
          ].map((s, i) => (
            <div key={i} className="text-center relative">
              <div className="w-12 h-12 rounded-full bg-accent/20 text-accent flex items-center justify-center font-bold text-lg mx-auto mb-4">
                {s.step}
              </div>
              <h3 className="font-display font-bold text-lg mb-2">{s.title}</h3>
              <p className="text-sm text-muted">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="py-20 px-6 max-w-7xl mx-auto">
        <h2 className="font-display font-bold text-3xl text-center mb-2">Simple Pricing</h2>
        <p className="text-muted text-center mb-8">Start free, upgrade as you grow.</p>

        <div className="flex justify-center mb-10">
          <div className="bg-surface border border-border-subtle rounded-lg p-1 inline-flex">
            <button
              onClick={() => setBillingInterval('monthly')}
              className={`px-4 py-1.5 rounded-md text-sm transition-colors ${!isYearly ? 'bg-elevated text-white' : 'text-muted'}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingInterval('yearly')}
              className={`px-4 py-1.5 rounded-md text-sm transition-colors ${isYearly ? 'bg-elevated text-white' : 'text-muted'}`}
            >
              Yearly (save ~17%)
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-4 gap-6">
          {plans.map((plan) => {
            const price = isYearly ? plan.yearlyPrice : plan.monthlyPrice;
            const isFeatured = plan.tier === 'pro';
            const isCurrent = user?.subscription_tier === plan.tier;

            return (
              <div
                key={plan.tier}
                className={`bg-surface border rounded-xl p-6 flex flex-col ${
                  isFeatured ? 'border-accent ring-1 ring-accent/30' : 'border-border-subtle'
                }`}
              >
                {isFeatured && (
                  <div className="bg-accent text-black text-xs font-semibold px-3 py-1 rounded-full self-start mb-3">
                    Most Popular
                  </div>
                )}
                <h3 className="font-display font-bold text-lg capitalize">{plan.name}</h3>
                <p className="text-3xl font-bold mt-2">
                  ${price}
                  <span className="text-sm text-muted font-normal">/{isYearly ? 'yr' : 'mo'}</span>
                </p>
                <ul className="mt-5 space-y-2 flex-1">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <span className="text-success mt-0.5 shrink-0">✓</span>
                      <span className="text-muted">{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => handleSelectPlan(plan.tier)}
                  disabled={loadingTier === plan.tier || isCurrent}
                  className={`mt-6 w-full rounded-xl py-2.5 font-semibold text-sm transition-colors disabled:opacity-50 ${
                    isCurrent
                      ? 'bg-surface border border-border-subtle text-muted'
                      : isFeatured
                      ? 'bg-accent hover:bg-accent-light text-black'
                      : 'bg-elevated hover:bg-border-subtle text-white'
                  }`}
                >
                  {isCurrent ? 'Current Plan' : loadingTier === plan.tier ? 'Loading...' : plan.tier === 'free' ? 'Get Started' : 'Upgrade'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border-subtle py-12 px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <span className="font-display font-bold text-accent">Embroidery AI</span>
          <p className="text-sm text-muted">© {new Date().getFullYear()} Embroidery AI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
