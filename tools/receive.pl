# Recibe por HTTP un único archivo y lo guarda. Uso: perl receive.pl puerto destino
use strict;
use warnings;
use IO::Socket::INET;

my ($port, $target) = @ARGV;
my $server = IO::Socket::INET->new(LocalAddr => '127.0.0.1', LocalPort => $port, Listen => 1, ReuseAddr => 1) or die "Puerto $port: $!";
my $client = $server->accept or die $!;
binmode $client;
my ($request, $length) = ('', 0);
while (my $line = <$client>) {
  $request ||= $line;
  $length = $1 if $line =~ /^Content-Length:\s*(\d+)/i;
  last if $line =~ /^\r?\n$/;
}
my $body = '';
while (length $body < $length) {
  read($client, $body, $length - length $body, length $body) or last;
}
print $client "HTTP/1.1 200 OK\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
close $client;
die "$body\n" if $request =~ m{/error};
open my $out, '>:raw', $target or die $!;
print $out $body;
close $out;
print "$target: $length bytes\n";
