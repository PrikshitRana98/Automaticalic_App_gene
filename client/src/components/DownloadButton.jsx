export default function DownloadButton({ href }) {
  return (
    <a className="download-button" href={href} download>
      Download APK
    </a>
  );
}
