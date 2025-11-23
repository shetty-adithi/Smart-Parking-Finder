$(function(){

  function flashReserved(){
    $('.spot.reserved').each(function(i, el){
      $(el).stop(true,true).animate({opacity: .6}, 180).animate({opacity: 1}, 180);
    });
  }
  setInterval(flashReserved, 3000);

  $('a.nav-link').on('click', function(e){
    const href = $(this).attr('href') || '';
    if(href.indexOf('#') === 0){
      e.preventDefault();
      const $target = $(href);
      if($target.length){
        $('html,body').animate({scrollTop: $target.offset().top}, 600);
      }
    }
  });

  function computeCols(){
    const w = $(window).width();
    const cols = w < 576 ? 2 : (w < 992 ? 3 : 4);
    const el = angular.element(document.querySelector('[ng-controller]'));
    if(el && el.scope){
      try {
        const scope = el.scope();
        if(scope && scope.vm && scope.vm.mapCols !== cols){
          scope.$applyAsync(function(){
            scope.vm.mapCols = cols;
          });
        }
      } catch(e){}
    }
  }

  computeCols();
  $(window).on('resize', computeCols);

});
// assets/js/ui.js
(function(){
  'use strict';
  window.SPUI = {
    toast: function(msg){ try{ alert(msg); } catch(e){ console.log(msg); } }
  };
})();

