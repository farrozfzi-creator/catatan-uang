import React, { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Animated,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function TombolAnimasi({ children, onPress, style }) {
  const skala = useRef(new Animated.Value(1)).current;

  function gerakkan(ke) {
    Animated.spring(skala, {
      toValue: ke,
      useNativeDriver: true,
      speed: 30,
      bounciness: 100,
    }).start();
  }

  return (
    <AnimatedPressable
      style={[style, { transform: [{ scale: skala }] }]}
      onPress={onPress}
      onPressIn={() => gerakkan(0.94)}
      onPressOut={() => gerakkan(1)}
    >
      {children}
    </AnimatedPressable>
  );
}

const hariIni = () => {
  const sekarang = new Date();
  const bulan = String(sekarang.getMonth() + 1).padStart(2, '0');
  const hari = String(sekarang.getDate()).padStart(2, '0');
  return `${sekarang.getFullYear()}-${bulan}-${hari}`;
};

const rupiah = (jumlah) => `Rp ${Math.round(jumlah).toLocaleString('id-ID')}`;

function tanggalValid(teks) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teks)) return false;

  const [tahun, bulan, hari] = teks.split('-').map(Number);
  const tanggal = new Date(tahun, bulan - 1, hari);

  return (
    tanggal.getFullYear() === tahun &&
    tanggal.getMonth() === bulan - 1 &&
    tanggal.getDate() === hari
  );
}

export default function App() {
  const [catatan, setCatatan] = useState([]);
  const [nominal, setNominal] = useState('');
  const [tanggal, setTanggal] = useState(hariIni);
  const [jenis, setJenis] = useState('keluar');
  const [gaji, setGaji] = useState('');
  const [tanggalGaji, setTanggalGaji] = useState(hariIni);
  const [bulanDipilih, setBulanDipilih] = useState(() => {
    const sekarang = new Date();
    return new Date(sekarang.getFullYear(), sekarang.getMonth(), 1);
  });
  const [catatanDimuat, setCatatanDimuat] = useState(false);

  useEffect(() => {
    let aktif = true;

    async function muatCatatan() {
      try {
        const tersimpan = await AsyncStorage.getItem('catatan-uang-v1');
        if (!aktif) return;

        if (tersimpan !== null) {
          const data = JSON.parse(tersimpan);
          if (!Array.isArray(data)) {
            throw new Error('Format catatan tidak valid.');
          }
          setCatatan(data);
        }

        setCatatanDimuat(true);
      } catch (error) {
        console.error('Gagal memuat catatan:', error);
        Alert.alert(
          'Catatan belum termuat',
          'Penyimpanan tidak bisa dibaca. Catatan lama tidak akan ditimpa.'
        );
      }
    }

    muatCatatan();

    return () => {
      aktif = false;
    };
  }, []);

  useEffect(() => {
    if (!catatanDimuat) return;

    AsyncStorage.setItem('catatan-uang-v1', JSON.stringify(catatan)).catch(
      (error) => {
        console.error('Gagal menyimpan catatan:', error);
        Alert.alert('Belum tersimpan', 'Catatan gagal disimpan di HP.');
      }
    );
  }, [catatan, catatanDimuat]);

  const kunciBulan = `${bulanDipilih.getFullYear()}-${String(
    bulanDipilih.getMonth() + 1
  ).padStart(2, '0')}`;

  const catatanBulan = catatan
    .filter((item) => item.tanggal.startsWith(kunciBulan))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const pemasukan = catatanBulan
    .filter((item) => item.jenis === 'masuk')
    .reduce((total, item) => total + item.jumlah, 0);

  const pengeluaran = catatanBulan
    .filter((item) => item.jenis === 'keluar')
    .reduce((total, item) => total + item.jumlah, 0);

  const jumlahHari = new Date(
    bulanDipilih.getFullYear(),
    bulanDipilih.getMonth() + 1,
    0
  ).getDate();

  const dataHarian = Array.from({ length: jumlahHari }, (_, indeks) => ({
    hari: indeks + 1,
    masuk: 0,
    keluar: 0,
  }));

  catatanBulan.forEach((item) => {
    const indeksHari = Number(item.tanggal.slice(-2)) - 1;
    if (item.jenis === 'masuk') {
      dataHarian[indeksHari].masuk += item.jumlah;
    } else {
      dataHarian[indeksHari].keluar += item.jumlah;
    }
  });

  const nilaiGrafikTertinggi = Math.max(
    1,
    ...dataHarian.map((item) => Math.max(item.masuk, item.keluar))
  );

  function tambahCatatan() {
    const jumlah = Number(nominal.replace(',', '.'));

    if (!Number.isFinite(jumlah) || jumlah <= 0) {
      Alert.alert('Nominal belum benar', 'Masukkan jumlah lebih dari 0.');
      return;
    }
    if (!tanggalValid(tanggal)) {
      Alert.alert('Tanggal belum benar', 'Gunakan format YYYY-MM-DD.');
      return;
    }

    setCatatan((daftar) => [
      {
        id: `${Date.now()}-${Math.random()}`,
        jumlah,
        jenis,
        tanggal,
        nama: jenis === 'masuk' ? 'Uang masuk' : 'Uang keluar',
      },
      ...daftar,
    ]);
    setNominal('');
  }

  function simpanGaji() {
    const jumlah = Number(gaji.replace(',', '.'));

    if (!Number.isFinite(jumlah) || jumlah <= 0) {
      Alert.alert('Nominal belum benar', 'Masukkan jumlah gaji lebih dari 0.');
      return;
    }
    if (!tanggalValid(tanggalGaji)) {
      Alert.alert('Tanggal belum benar', 'Gunakan format YYYY-MM-DD.');
      return;
    }

    const bulanGaji = tanggalGaji.slice(0, 7);
    setCatatan((daftar) => [
      ...daftar.filter(
        (item) => !(item.nama === 'Gaji' && item.tanggal.startsWith(bulanGaji))
      ),
      {
        id: `${Date.now()}-${Math.random()}`,
        jumlah,
        jenis: 'masuk',
        tanggal: tanggalGaji,
        nama: 'Gaji',
      },
    ]);
    setGaji('');
  }

  function geserBulan(jumlah) {
    setBulanDipilih(
      (sebelumnya) =>
        new Date(
          sebelumnya.getFullYear(),
          sebelumnya.getMonth() + jumlah,
          1
        )
    );
  }

  return (
    <SafeAreaView style={styles.layar}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.isi}>
        <Text style={styles.judul}>Catatan Uang</Text>

        <View style={styles.pilihBulan}>
          <TombolAnimasi onPress={() => geserBulan(-1)}>
            <Text style={styles.panah}>{"<"}</Text>
          </TombolAnimasi>
          <Text style={styles.namaBulan}>
            {bulanDipilih.toLocaleDateString('id-ID', {
              month: 'long',
              year: 'numeric',
            })}
          </Text>
          <TombolAnimasi onPress={() => geserBulan(1)}>
            <Text style={styles.panah}>{">"}</Text>
          </TombolAnimasi>
        </View>

        <View style={styles.kartuSaldo}>
          <Text style={styles.labelSaldo}>Sisa bulan ini</Text>
          <Text style={styles.angkaSaldo}>
            {rupiah(pemasukan - pengeluaran)}
          </Text>
        </View>

        <View style={styles.baris}>
          <View style={styles.kartuRingkasan}>
            <Text>Uang masuk</Text>
            <Text style={styles.angkaMasuk}>{rupiah(pemasukan)}</Text>
          </View>
          <View style={styles.kartuRingkasan}>
            <Text>Uang keluar</Text>
            <Text style={styles.angkaKeluar}>{rupiah(pengeluaran)}</Text>
          </View>
        </View>

        <Text style={styles.judulBagian}>Gaji bulanan</Text>
        <TextInput
          style={styles.kolom}
          value={gaji}
          onChangeText={setGaji}
          placeholder="Jumlah gaji, contoh: 5000000"
          keyboardType="decimal-pad"
        />
        <TextInput
          style={styles.kolom}
          value={tanggalGaji}
          onChangeText={setTanggalGaji}
          placeholder="Tanggal gajian: YYYY-MM-DD"
          autoCapitalize="none"
        />
        <TombolAnimasi style={styles.tombolGaji} onPress={simpanGaji}>
          <Text style={styles.teksTombol}>Simpan gaji bulan ini</Text>
        </TombolAnimasi>

        <Text style={styles.judulBagian}>Catat uang masuk atau keluar</Text>
        <TextInput
          style={styles.kolom}
          value={nominal}
          onChangeText={setNominal}
          placeholder="Jumlah, contoh: 25000"
          keyboardType="decimal-pad"
        />
        <TextInput
          style={styles.kolom}
          value={tanggal}
          onChangeText={setTanggal}
          placeholder="Tanggal: YYYY-MM-DD"
          autoCapitalize="none"
        />

        <View style={styles.baris}>
          <TombolAnimasi
            style={[styles.tombolJenis, jenis === 'keluar' && styles.terpilih]}
            onPress={() => setJenis('keluar')}
          >
            <Text>Uang keluar</Text>
          </TombolAnimasi>
          <TombolAnimasi
            style={[styles.tombolJenis, jenis === 'masuk' && styles.terpilih]}
            onPress={() => setJenis('masuk')}
          >
            <Text>Uang masuk</Text>
          </TombolAnimasi>
        </View>

        <TombolAnimasi style={styles.tombolTambah} onPress={tambahCatatan}>
          <Text style={styles.teksTombol}>Simpan catatan</Text>
        </TombolAnimasi>

        <Text style={styles.judulBagian}>Grafik harian</Text>
        <View style={styles.keteranganGrafik}>
          <Text style={styles.teksMasuk}>■ Masuk</Text>
          <Text style={styles.teksKeluar}>■ Keluar</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.grafik}>
            {dataHarian.map((item) => (
              <View key={item.hari} style={styles.kolomGrafik}>
                <View style={styles.batangBerdampingan}>
                  <View
                    style={[
                      styles.batang,
                      styles.batangMasuk,
                      { height: (item.masuk / nilaiGrafikTertinggi) * 100 },
                    ]}
                  />
                  <View
                    style={[
                      styles.batang,
                      styles.batangKeluar,
                      { height: (item.keluar / nilaiGrafikTertinggi) * 100 },
                    ]}
                  />
                </View>
                <Text style={styles.labelHari}>{item.hari}</Text>
              </View>
            ))}
          </View>
        </ScrollView>

        <Text style={styles.judulBagian}>Riwayat bulan ini</Text>
        {catatanBulan.length === 0 ? (
          <Text>Belum ada catatan untuk bulan ini.</Text>
        ) : (
          catatanBulan.map((item) => (
            <View key={item.id} style={styles.kartuRiwayat}>
              <View>
                <Text>{item.nama}</Text>
                <Text style={styles.tanggalRiwayat}>{item.tanggal}</Text>
              </View>
              <Text>{rupiah(item.jumlah)}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  layar: { flex: 1, backgroundColor: '#f3f6f4' },
  isi: { padding: 20 },
  judul: { fontSize: 28, fontWeight: 'bold', marginBottom: 16 },
  pilihBulan: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  panah: { fontSize: 24, paddingHorizontal: 12 },
  namaBulan: { fontSize: 18, fontWeight: 'bold' },
  kartuSaldo: { backgroundColor: '#174a3a', padding: 20, borderRadius: 16 },
  labelSaldo: { color: 'white' },
  angkaSaldo: { color: 'white', fontSize: 26, fontWeight: 'bold', marginTop: 8 },
  baris: { flexDirection: 'row', marginTop: 12 },
  kartuRingkasan: {
    flex: 1,
    backgroundColor: 'white',
    padding: 14,
    borderRadius: 12,
    marginRight: 8,
  },
  angkaMasuk: { color: '#16834b', fontWeight: 'bold', marginTop: 8 },
  angkaKeluar: { color: '#c43d3d', fontWeight: 'bold', marginTop: 8 },
  judulBagian: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 24,
    marginBottom: 10,
  },
  kolom: {
    backgroundColor: 'white',
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
    marginBottom: 8,
  },
  tombolGaji: {
    backgroundColor: '#367a5b',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  tombolJenis: {
    flex: 1,
    backgroundColor: 'white',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginRight: 8,
  },
  terpilih: { backgroundColor: '#d9eee3' },
  tombolTambah: {
    backgroundColor: '#174a3a',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  teksTombol: { color: 'white', fontWeight: 'bold' },
  keteranganGrafik: { flexDirection: 'row', marginBottom: 8 },
  teksMasuk: { color: '#16834b', marginRight: 16 },
  teksKeluar: { color: '#c43d3d' },
  grafik: { flexDirection: 'row', alignItems: 'flex-end', paddingVertical: 8 },
  kolomGrafik: { width: 28, alignItems: 'center', marginRight: 4 },
  batangBerdampingan: {
    height: 105,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  batang: {
    width: 9,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    marginHorizontal: 1,
  },
  batangMasuk: { backgroundColor: '#16834b' },
  batangKeluar: { backgroundColor: '#c43d3d' },
  labelHari: { fontSize: 11, marginTop: 4 },
  kartuRiwayat: {
    backgroundColor: 'white',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tanggalRiwayat: { color: '#666', marginTop: 4 },
});