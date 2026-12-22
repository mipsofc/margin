param([Parameter(Mandatory)][string]$File)
$ErrorActionPreference = 'Stop'
$cert = Get-Item "Cert:\CurrentUser\My\$env:MARGIN_SIGNER"
$options = @{}
if ($cert.Subject -ne $cert.Issuer) {
    $options.TimestampServer = 'http://timestamp.digicert.com'
}
$result = Set-AuthenticodeSignature -FilePath $File -Certificate $cert -HashAlgorithm SHA256 @options
if ($result.SignerCertificate.Thumbprint -ne $cert.Thumbprint) { throw 'Unexpected Windows signer.' }
if ($result.Status -ne 'Valid') {
    if ($cert.Subject -ne $cert.Issuer -or $result.StatusMessage -notmatch 'root certificate which is not trusted') {
        throw $result.StatusMessage
    }
    Write-Warning 'Self-signed Margin certificate. Windows does not trust this publisher by default.'
}
