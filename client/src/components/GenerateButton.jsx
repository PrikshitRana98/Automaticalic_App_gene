export default function GenerateButton({ onClick, disabled, loading }) {
  return (
    <button
      type="button"
      className="generate-button"
      onClick={onClick}
      disabled={disabled || loading}
    >
      {loading ? 'Building...' : 'Generate Android APK'}
    </button>
  );
}
