// assets/js/app.js
(function(){
  'use strict';

  angular.module('parkingApp', [])
    .factory('StorageService', StorageService)
    .factory('DataService', DataService)
    .controller('MainCtrl', MainCtrl)
    .controller('AuthCtrl', AuthCtrl)
    .controller('ParkingCtrl', ParkingCtrl)
    .controller('ResCtrl', ResCtrl)
    .run(AppRun);

  function StorageService($window){
    const ls = $window.localStorage;
    return {
      get: (k, def) => {
        try { const v = ls.getItem(k); return v ? JSON.parse(v) : (def === undefined ? null : def); } catch(e){ return def; }
      },
      set: (k, v) => ls.setItem(k, JSON.stringify(v)),
      remove: (k) => ls.removeItem(k)
    };
  }
  StorageService.$inject = ['$window'];

  function DataService(StorageService){
    const AREAS = ['Downtown','Riverside','North','Old Town','Harbor','Tech Park','University','Midtown'];
    const SPOTS_KEY = 'sp_spots';
    const RES_KEY = 'sp_reservations';
    const USER_KEY = 'sp_user';

    function _generateDefaultSpots(){
      const spots = [];
      for(let i=1;i<=50;i++){
        const area = AREAS[(i-1) % AREAS.length];
        const baseDist = (((i-1) % 8) * 0.5) + Math.floor((i-1)/8) * 0.08;
        const distance = Math.round((0.4 + baseDist + ((i%3)*0.18)) * 10) / 10;
        const price = 20 + ((i % 5) * 7);
        const capacity = 6 + ((i + 2) % 10);
        const spot = {
          id: 's' + i,
          name: (i <= 9 ? 'Spot 0' + i : 'Spot ' + i) + ' — ' + area,
          area: area,
          distance: distance,
          price: price,
          capacity: capacity,
          occupied: false,
          reserved: false
        };
        spots.push(spot);
      }
      [3,7,12,18,23,29,37,44].forEach(n => { if(spots[n-1]) spots[n-1].occupied = true; });
      [5,11,14,21,33,41].forEach(n => { if(spots[n-1]) spots[n-1].reserved = true; });
      return spots;
    }

    function _loadSpots(){
      let s = StorageService.get(SPOTS_KEY, null);
      if(!s || !Array.isArray(s) || s.length < 1){
        const defaults = _generateDefaultSpots();
        StorageService.set(SPOTS_KEY, defaults);
        s = defaults;
      }
      return angular.copy(s);
    }
    function _saveSpots(spots){ StorageService.set(SPOTS_KEY, spots); }

    function getSpots(){ return _loadSpots(); }
    function getAreas(){ return Array.from(new Set(_loadSpots().map(s=>s.area))); }
    function getReservations(){ return StorageService.get(RES_KEY, []); }
    function saveReservations(list){ StorageService.set(RES_KEY, list || []); }
    function getUser(){ return StorageService.get(USER_KEY, null); }
    function saveUser(u){ StorageService.set(USER_KEY,u); }
    function removeUser(){ StorageService.remove(USER_KEY); }

    return { getSpots, getAreas, getReservations, saveReservations, getUser, saveUser, removeUser };
  }
  DataService.$inject = ['StorageService'];

  function MainCtrl(DataService){
    const vm = this;
    vm.stats = {};
    vm.init = init;
    function init(){
      const spots = DataService.getSpots();
      const reservations = DataService.getReservations();
      vm.stats.total = spots.reduce((acc,s)=>acc + (s.capacity || 1),0);
      vm.stats.available = spots.filter(s=>!s.occupied && !s.reserved).length;
      vm.stats.avgPrice = Math.round((spots.reduce((acc,s)=>acc + (s.price||0),0) / spots.length) || 25);
    }
    vm.init();
  }
  MainCtrl.$inject = ['DataService'];

  function AuthCtrl($window, DataService){
    const vm = this;
    vm.email=''; vm.name=''; vm.user = DataService.getUser();
    vm.login = function(){
      if(!vm.email || !vm.name){ $window.alert('Enter email and name'); return; }
      vm.user = { email: vm.email, name: vm.name };
      DataService.saveUser(vm.user);
      vm.email=''; vm.name='';
      $window.alert('Logged in as ' + vm.user.name);
    };
    vm.logout = function(){ DataService.removeUser(); vm.user = null; $window.alert('Logged out'); };
  }
  AuthCtrl.$inject = ['$window', 'DataService'];

  function ParkingCtrl($window, DataService, $timeout){
    const vm = this;
    vm.spots = []; vm.displayedSpots = []; vm.areas = []; vm.filter = { area:'', maxDistance:6 }; vm.sortBy='availability';
    vm.reservations = []; vm.user = DataService.getUser();
    vm.init = init; vm.applyFilters = applyFilters; vm.resetFilters = resetFilters; vm.toggleReserve = toggleReserve; vm.getOrder = getOrder; vm.cancelReservation = cancelReservation; vm.loadReservations = loadReservations;
    init();

    function init(){ vm.spots = DataService.getSpots(); vm.areas = DataService.getAreas(); loadReservations(); applyFilters(); }
    function loadReservations(){ vm.reservations = DataService.getReservations() || []; vm.spots.forEach(s => s.reserved = !!vm.reservations.find(r=>r.spotId===s.id)); vm.displayedSpots = vm.spots; }
    function applyFilters(){ let list = vm.spots.slice(); if(vm.filter.area) list = list.filter(s => s.area === vm.filter.area); if(vm.filter.maxDistance !== undefined) list = list.filter(s => (s.distance||0) <= vm.filter.maxDistance); vm.displayedSpots = list; }
    function resetFilters(){ vm.filter={area:'', maxDistance:6}; vm.sortBy='availability'; applyFilters(); }
    function getOrder(key){ if(key==='price') return 'price'; if(key==='distance') return 'distance'; return function(a,b){ const avA = (!a.occupied && !a.reserved) ? 0 : 1; const avB = (!b.occupied && !b.reserved) ? 0 : 1; if(avA!==avB) return avA-avB; return (a.price||0)-(b.price||0); }; }

    function toggleReserve(spot,$event){
      $event && $event.preventDefault && $event.preventDefault();
      vm.user = DataService.getUser();
      if(!vm.user){ $window.alert('Please login first'); return; }
      if(spot.reserved){ const res=vm.reservations.find(r=>r.spotId===spot.id); if(res) cancelReservation(res.id); return; }
      if(spot.occupied){ $window.alert('Spot occupied — cannot reserve'); return; }
      const reservation = { id:'r'+Date.now()+Math.floor(Math.random()*90), spotId:spot.id, name:spot.name, area:spot.area, price:spot.price, ts:Date.now(), user:vm.user };
      vm.reservations.push(reservation);
      DataService.saveReservations(vm.reservations);
      const s=vm.spots.find(x=>x.id===spot.id); if(s) s.reserved=true;
      applyFilters();
      $timeout(()=> $window.alert('Reserved: ' + reservation.name), 10);
    }

    function cancelReservation(resId){
      vm.reservations = vm.reservations.filter(r=>r.id!==resId);
      DataService.saveReservations(vm.reservations);
      vm.spots.forEach(s=> s.reserved = !!vm.reservations.find(r=>r.spotId===s.id));
      applyFilters();
      $window.alert('Reservation cancelled.');
    }
  }
  ParkingCtrl.$inject = ['$window','DataService','$timeout'];

  function ResCtrl($window, DataService, $timeout){
    const vm = this;
    vm.reservations = []; vm.loadReservations = loadReservations; vm.cancelReservation = cancelReservation;
    loadReservations();
    function loadReservations(){ vm.reservations = DataService.getReservations() || []; }
    function cancelReservation(id){ if(!$window.confirm('Cancel?')) return; vm.reservations = vm.reservations.filter(r=>r.id!==id); DataService.saveReservations(vm.reservations); $timeout(()=> $window.alert('Cancelled.'), 10); }
  }
  ResCtrl.$inject = ['$window','DataService','$timeout'];

  function AppRun($rootScope, DataService){ DataService.getSpots(); }
  AppRun.$inject = ['$rootScope','DataService'];

})();
